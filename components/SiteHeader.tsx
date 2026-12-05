'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface SiteHeaderProps {
  variant: 'home' | 'talent';
}

function LogoMark({ stroke = '#5DA9FF', checkStroke = '#2B85E8' }: { stroke?: string; checkStroke?: string }) {
  return (
    <svg width="36" height="36" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="45" cy="42" r="30" fill="none" stroke={stroke} strokeWidth="12" />
      <path d="M67 64L88 85" stroke={stroke} strokeWidth="12" strokeLinecap="round" />
      <path d="M31 42L41 52L58 31" fill="none" stroke={checkStroke} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SiteHeader({ variant }: SiteHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isTalent = variant === 'talent';

  const navLinks = isTalent
    ? [
        { label: 'Home', href: '/' },
        { label: 'Services', href: '/#services' },
        { label: 'How We Work', href: '/#process' },
        { label: 'Team', href: '/#team' },
        { label: 'Our Work', href: '/#work' },
        { label: 'Talent Network', href: '/talent-network', active: true },
      ]
    : [
        { label: 'Services', href: '#services' },
        { label: 'How we work', href: '#process' },
        { label: 'Team', href: '#team' },
        { label: 'Our work', href: '#work' },
        { label: 'Talent Network', href: '/talent-network' },
      ];

  const mobileLinkStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    minHeight: 48,
    padding: '0 12px',
    borderRadius: 10,
    font: '500 16px Inter, sans-serif',
    color: '#0F2540',
    textDecoration: 'none',
  };

  return (
    <header style={{ background: '#fff', borderBottom: '1px solid #E1ECFA', position: 'relative', zIndex: 30 }}>
      <div className="lv-header-inner">
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          <LogoMark />
          <span style={{ font: '700 22px/1 Poppins,sans-serif', letterSpacing: '-0.02em' }}>
            <span style={{ color: '#2B85E8' }}>Lead</span><span style={{ color: '#5DA9FF' }}>Verify</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="lv-header-nav" aria-label="Primary navigation">
          {navLinks.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              style={{
                color: item.active ? '#1D5FB8' : '#44546A',
                fontWeight: item.active ? 600 : 500,
                textDecoration: 'none',
              }}
            >
              {item.label}
            </Link>
          ))}
          {isTalent ? (
            <Link
              href="/#contact"
              style={{
                display: 'inline-flex', alignItems: 'center', minHeight: 48,
                padding: '0 24px', borderRadius: 12, font: '600 15px Poppins',
                textDecoration: 'none', border: '2px solid #1D5FB8', color: '#1D5FB8',
              }}
            >
              Book a Discovery Call
            </Link>
          ) : (
            <a
              href="#contact"
              style={{
                display: 'inline-flex', alignItems: 'center', minHeight: 48,
                padding: '0 24px', borderRadius: 12, font: '600 15px Poppins',
                textDecoration: 'none', background: '#1D5FB8', color: '#fff',
              }}
            >
              Book a discovery call
            </a>
          )}
        </nav>

        {/* Mobile Quick Action + Menu Toggle */}
        <div className="lv-header-mobile-controls">
          <Link
            href={isTalent ? '/talent-network/apply' : '/talent-network'}
            style={{
              display: 'inline-flex', alignItems: 'center', minHeight: 40,
              padding: '0 14px', borderRadius: 10, font: '600 13px Poppins',
              textDecoration: 'none', background: '#1D5FB8', color: '#fff', whiteSpace: 'nowrap',
            }}
          >
            {isTalent ? 'Apply free' : 'Talent Network'}
          </Link>
          <button
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="lv-mobile-nav-drawer"
            onClick={() => setMenuOpen((prev) => !prev)}
            style={{
              width: 44, height: 44, borderRadius: 10, border: '1px solid #D5E3F5',
              background: '#fff', color: '#0F2540', display: 'inline-flex',
              alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0,
            }}
          >
            {menuOpen ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Collapsible Drawer */}
      {menuOpen && (
        <nav id="lv-mobile-nav-drawer" className="lv-mobile-drawer" aria-label="Mobile navigation">
          {navLinks.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              style={{
                ...mobileLinkStyle,
                color: item.active ? '#1D5FB8' : '#0F2540',
                fontWeight: item.active ? 600 : 500,
                background: item.active ? '#EEF5FF' : 'transparent',
              }}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href={isTalent ? '/talent-network/apply' : '/#contact'}
            onClick={() => setMenuOpen(false)}
            style={{
              marginTop: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 48,
              borderRadius: 12,
              background: '#1D5FB8',
              color: '#fff',
              font: '600 15px Poppins, sans-serif',
              textDecoration: 'none',
            }}
          >
            {isTalent ? 'Register for free' : 'Book a discovery call'}
          </Link>
        </nav>
      )}
    </header>
  );
}
