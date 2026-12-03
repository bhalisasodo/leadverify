'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';

function LogoMark() {
  return (
    <svg width="36" height="36" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="45" cy="42" r="30" fill="none" stroke="#5DA9FF" strokeWidth="12" />
      <path d="M67 64L88 85" stroke="#5DA9FF" strokeWidth="12" strokeLinecap="round" />
      <path d="M31 42L41 52L58 31" fill="none" stroke="#2B85E8" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verifyAdminAccessAndRedirect = async () => {
    const res = await fetch('/api/admin/me');
    if (!res.ok) {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || 'This account is not authorised for Talent Admin access.');
    }
    router.push('/admin');
    router.refresh();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        throw new Error(signInError.message);
      }

      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const totp = factors?.totp?.[0];
        if (totp) {
          setMfaFactorId(totp.id);
          setLoading(false);
          return;
        }
      }

      await verifyAdminAccessAndRedirect();
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId) return;
    setError(null);
    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: mfaError } = await supabase.auth.mfa.challengeAndVerify({
        factorId: mfaFactorId,
        code: mfaCode.trim(),
      });
      if (mfaError) {
        throw new Error(mfaError.message);
      }

      await verifyAdminAccessAndRedirect();
    } catch (err: any) {
      setError(err?.message || 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#EEF5FF', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, fontFamily: 'Inter, sans-serif' }}>
      <div style={{ width: '100%', maxWidth: 420, background: '#fff', border: '1px solid #D5E3F5', borderRadius: 16, padding: 32, boxShadow: '0 8px 30px rgba(15, 37, 64, 0.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
          <LogoMark />
          <div>
            <div style={{ font: '700 20px/1 Poppins, sans-serif' }}>
              <span style={{ color: '#2B85E8' }}>Lead</span><span style={{ color: '#5DA9FF' }}>Verify</span>
            </div>
            <div style={{ font: '600 11px Poppins, sans-serif', color: '#44546A', letterSpacing: '.08em', textTransform: 'uppercase', marginTop: 4 }}>
              Talent Admin Portal
            </div>
          </div>
        </div>

        <h1 style={{ margin: '0 0 6px', font: '700 24px Poppins, sans-serif', color: '#0F2540' }}>
          {mfaFactorId ? 'Two-factor verification' : 'Administrator sign in'}
        </h1>
        <p style={{ margin: '0 0 24px', font: '400 14px Inter, sans-serif', color: '#44546A' }}>
          {mfaFactorId
            ? 'Enter the 6-digit code from your authenticator app.'
            : 'Authorised LeadVerify staff only. All access is audited.'}
        </p>

        {error && (
          <div style={{ background: '#FFF5F5', border: '1px solid #FEB2B2', borderRadius: 8, padding: '10px 14px', color: '#C53030', fontSize: 13, marginBottom: 16 }}>
            {error}
          </div>
        )}

        {!mfaFactorId ? (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label htmlFor="admin-email" style={{ display: 'block', font: '500 13px Inter', color: '#44546A', marginBottom: 6 }}>
                Work email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@leadverify.co.za"
                style={{ width: '100%', boxSizing: 'border-box', minHeight: 44, padding: '10px 14px', border: '1px solid #9DB4D0', borderRadius: 10, fontSize: 14 }}
              />
            </div>

            <div>
              <label htmlFor="admin-password" style={{ display: 'block', font: '500 13px Inter', color: '#44546A', marginBottom: 6 }}>
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', boxSizing: 'border-box', minHeight: 44, padding: '10px 14px', border: '1px solid #9DB4D0', borderRadius: 10, fontSize: 14 }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                minHeight: 46, borderRadius: 10, border: 'none', background: '#1D5FB8',
                color: '#fff', font: '600 15px Poppins, sans-serif', cursor: 'pointer', marginTop: 4,
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleMfaVerify} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label htmlFor="admin-mfa" style={{ display: 'block', font: '500 13px Inter', color: '#44546A', marginBottom: 6 }}>
                Authenticator code
              </label>
              <input
                id="admin-mfa"
                type="text"
                inputMode="numeric"
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="123456"
                style={{ width: '100%', boxSizing: 'border-box', minHeight: 44, padding: '10px 14px', border: '1px solid #9DB4D0', borderRadius: 10, fontSize: 16, letterSpacing: '0.2em' }}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              style={{
                minHeight: 46, borderRadius: 10, border: 'none', background: '#1D5FB8',
                color: '#fff', font: '600 15px Poppins, sans-serif', cursor: 'pointer',
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? 'Verifying...' : 'Verify & Continue'}
            </button>
          </form>
        )}

        <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid #E1ECFA', textAlign: 'center' }}>
          <Link href="/" style={{ font: '500 13px Inter', color: '#1D5FB8', textDecoration: 'none' }}>
            ← Return to LeadVerify website
          </Link>
        </div>
      </div>
    </div>
  );
}
