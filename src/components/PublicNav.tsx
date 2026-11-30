'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, LogOut } from 'lucide-react';

interface PublicNavProps {
  user: { fullName: string; role: string } | null;
}

export function PublicNav({ user }: PublicNavProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  }

  const navLinks = [
    { href: '/', label: 'Events' },
    { href: '/results', label: 'Official Results' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 no-underline">
          <span className="w-9 h-9 rounded-xl bg-[#F2542D] text-white flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19h16" />
              <path d="M5 15l4-8 4 5 3-4 3 7" />
            </svg>
          </span>
          <span className="font-heading font-extrabold text-2xl uppercase tracking-wide text-[#0E1A2B]">TrackHub</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                pathname === item.href ? 'bg-slate-100 text-[#0E1A2B] font-semibold' : 'text-slate-600 hover:text-[#0E1A2B] hover:bg-slate-50'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <Link href="/console" className="th-btn-primary py-2 px-3.5 text-xs sm:text-sm">
                <LayoutDashboard className="w-4 h-4" />
                Back to Dashboard
                <span className="hidden sm:inline-block bg-white/95 text-[#0E1A2B] text-[10px] font-bold uppercase px-1.5 py-0.5 rounded">
                  {user.role.replace('_', ' ')}
                </span>
              </Link>
              <button onClick={handleLogout} className="th-btn-outline py-2 px-3 text-xs sm:text-sm" title="Sign Out">
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="th-btn-outline py-2 px-4 text-xs sm:text-sm">Sign In</Link>
              <Link href="/register?role=ATHLETE" className="hidden sm:inline-flex th-btn-navy py-2 px-4 text-xs sm:text-sm">Athlete Sign Up</Link>
              <Link href="/register?role=FAN" className="th-btn-primary py-2 px-4 text-xs sm:text-sm">Fan Sign Up</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
