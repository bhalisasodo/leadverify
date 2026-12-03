'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

interface AdminUserInfo {
  email: string;
  role: string;
}

function LogoMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="45" cy="42" r="30" fill="none" stroke="#fff" strokeWidth="12" />
      <path d="M67 64L88 85" stroke="#fff" strokeWidth="12" strokeLinecap="round" />
      <path d="M31 42L41 52L58 31" fill="none" stroke="#5DA9FF" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginRoute = pathname === '/admin/login';

  const [checkingAuth, setCheckingAuth] = useState(!isLoginRoute);
  const [adminUser, setAdminUser] = useState<AdminUserInfo | null>(null);

  useEffect(() => {
    if (isLoginRoute) {
      setCheckingAuth(false);
      return;
    }

    let cancelled = false;
    setCheckingAuth(true);

    fetch('/api/admin/me')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Unauthorized');
        }
        return res.json();
      })
      .then((data) => {
        if (!cancelled && data?.admin) {
          setAdminUser({ email: data.admin.email, role: data.admin.role });
          setCheckingAuth(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          router.replace('/admin/login');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isLoginRoute, pathname, router]);

  const handleSignOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/admin/login');
  };

  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (checkingAuth) {
    return (
      <div style={{ minHeight: '100vh', background: '#EEF5FF', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '500 15px Inter, sans-serif', color: '#44546A' }}>
        Verifying administrator session...
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', minHeight: '100vh', fontFamily: 'Inter, sans-serif' }}>
      {/* Dark Sidebar */}
      <aside style={{ background: '#0F2540', padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 8, color: '#B7CBE6' }}>
        <div style={{ padding: '0 8px 24px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <LogoMark />
          <span style={{ font: '700 20px Poppins', color: '#fff' }}>LeadVerify</span>
        </div>

        <div style={{ font: '600 11px Poppins', letterSpacing: '.12em', color: '#7E9BBF', padding: '8px 12px', textTransform: 'uppercase' }}>
          TALENT ADMIN
        </div>

        <Link
          href="/admin"
          style={{
            padding: '12px 16px', borderRadius: 10, font: '600 14px Inter',
            color: '#fff', background: '#1D5FB8', textDecoration: 'none',
          }}
        >
          Overview & Applications
        </Link>

        <Link
          href="/talent-network"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            padding: '12px 16px', borderRadius: 10, font: '500 14px Inter',
            color: '#B7CBE6', textDecoration: 'none',
          }}
        >
          Public Talent Portal ↗
        </Link>

        <div style={{ marginTop: 'auto', borderTop: '1px solid #1F3656', paddingTop: 16, paddingLeft: 12, paddingRight: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div>
            <div style={{ font: '600 13px Inter', color: '#fff', wordBreak: 'break-word' }}>
              {adminUser?.email || 'Admin User'}
            </div>
            <div style={{ font: '400 12px Inter', color: '#7E9BBF', textTransform: 'capitalize' }}>
              {adminUser?.role?.replace(/_/g, ' ') || 'Reviewer'}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            style={{
              background: 'rgba(255,255,255,0.08)', color: '#E2E8F0', border: '1px solid #2A4365',
              borderRadius: 8, padding: '8px 12px', font: '500 12px Inter', cursor: 'pointer', textAlign: 'left',
            }}
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main style={{ background: '#EEF5FF', minHeight: '100vh', overflowY: 'auto' }}>
        {children}
      </main>
    </div>
  );
}
