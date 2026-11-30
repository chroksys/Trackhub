'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, LogOut, Menu, X } from 'lucide-react';

interface PublicNavProps {
  user: { fullName: string; role: string } | null;
}

export function PublicNav({ user }: PublicNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setMobileOpen(false);
    router.push('/');
    router.refresh();
  }

  const navLinks = [
    { href: '/', label: 'Events' },
    { href: '/results', label: 'Official Results' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 no-underline shrink-0">
          <span className="w-9 h-9 rounded-xl bg-[#F2542D] text-white flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19h16" />
              <path d="M5 15l4-8 4 5 3-4 3 7" />
            </svg>
          </span>
          <span className="font-heading font-semibold text-2xl tracking-tight text-[#0E1A2B]">TrackHub</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3.5 py-2 rounded-full text-sm font-medium transition-colors ${
                pathname === item.href ? 'bg-slate-100 text-[#0E1A2B] font-semibold' : 'text-slate-600 hover:text-[#0E1A2B] hover:bg-slate-50'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-2">
          {user ? (
            <>
              <Link href="/console" className="th-btn-primary py-2 px-4 text-sm">
                <LayoutDashboard className="w-4 h-4" />
                Back to Dashboard
                <span className="bg-white/95 text-[#0E1A2B] text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full">
                  {user.role.replace('_', ' ')}
                </span>
              </Link>
              <button onClick={handleLogout} className="th-btn-outline py-2 px-3" title="Sign Out">
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="th-btn-outline py-2 px-4 text-sm">Sign In</Link>
              <Link href="/register?role=ATHLETE" className="th-btn-navy py-2 px-4 text-sm">Athlete Sign Up</Link>
              <Link href="/register?role=FAN" className="th-btn-primary py-2 px-4 text-sm">Fan Sign Up</Link>
            </>
          )}
        </div>

        {/* Mobile Quick Action + Hamburger */}
        <div className="flex md:hidden items-center gap-2">
          {user ? (
            <Link href="/console" className="th-btn-primary py-2 px-3.5 text-xs">
              <LayoutDashboard className="w-3.5 h-3.5" /> Dashboard
            </Link>
          ) : (
            <Link href="/login" className="th-btn-outline py-2 px-3.5 text-xs">Sign In</Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="w-10 h-10 rounded-full border border-slate-200 flex items-center justify-center text-[#0E1A2B] bg-white"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Panel */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-slate-200 px-4 pt-3 pb-5 space-y-2 shadow-lg">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`block px-4 py-3 rounded-xl text-sm font-medium ${
                pathname === item.href ? 'bg-slate-100 text-[#0E1A2B] font-semibold' : 'text-slate-700'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
            {user ? (
              <>
                <Link href="/console" onClick={() => setMobileOpen(false)} className="th-btn-primary w-full py-3">
                  <LayoutDashboard className="w-4 h-4" /> Back to Dashboard ({user.role.replace('_', ' ')})
                </Link>
                <button onClick={handleLogout} className="th-btn-outline w-full py-3 text-red-600 border-red-200">
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </>
            ) : (
              <>
                <Link href="/register?role=ATHLETE" onClick={() => setMobileOpen(false)} className="th-btn-navy w-full py-3">
                  Athlete Sign Up
                </Link>
                <Link href="/register?role=FAN" onClick={() => setMobileOpen(false)} className="th-btn-primary w-full py-3">
                  Fan Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
