'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  CalendarRange,
  ClipboardCheck,
  ExternalLink,
  FileSpreadsheet,
  Flag,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  QrCode,
  ShieldCheck,
  Ticket,
  UserCircle,
  Users,
  X,
} from 'lucide-react';

interface ConsoleShellProps {
  user: { fullName: string; email: string; role: string; initials: string };
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function ConsoleShell({ user, title, subtitle, children }: ConsoleShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAdmin = user.role === 'ADMIN' || user.role === 'ORGANIZER';

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  }

  const navItems = isAdmin
    ? [
        { href: '/console', label: 'Dashboard', icon: LayoutDashboard, match: (p: string) => p === '/console' },
        { href: '/console/events', label: 'Competitions', icon: CalendarRange, match: (p: string) => p.startsWith('/console/events') || p.startsWith('/console/races') || p.startsWith('/console/venues') },
        { href: '/console/athletes', label: 'Athletes & Results', icon: Users, match: (p: string) => p.startsWith('/console/athletes') || p.startsWith('/console/results') },
        { href: '/console/tickets', label: 'Ticketing & Sales', icon: Ticket, match: (p: string) => p.startsWith('/console/tickets') || p.startsWith('/console/payments') },
        { href: '/console/inventory', label: 'Vest & Gear Stock', icon: Package, match: (p: string) => p.startsWith('/console/inventory') },
        { href: '/console/scanner', label: 'Offline QR Scanner', icon: QrCode, match: (p: string) => p.startsWith('/console/scanner') },
        { href: '/console/analytics', label: 'Analytics', icon: BarChart3, match: (p: string) => p.startsWith('/console/analytics') },
        { href: '/console/marketing', label: 'Marketing & Comms', icon: Megaphone, match: (p: string) => p.startsWith('/console/marketing') },
        { href: '/console/reports', label: 'Reports', icon: FileSpreadsheet, match: (p: string) => p.startsWith('/console/reports') },
        { href: '/console/users', label: 'Users & Settings', icon: ShieldCheck, match: (p: string) => p.startsWith('/console/users') },
      ]
    : user.role === 'GATE_STAFF'
      ? [
          { href: '/console', label: 'Gate Overview', icon: LayoutDashboard, match: (p: string) => p === '/console' },
          { href: '/console/scanner', label: 'Offline QR Scanner', icon: QrCode, match: (p: string) => p.startsWith('/console/scanner') },
        ]
      : user.role === 'REFEREE'
        ? [
            { href: '/console', label: 'Referee Overview', icon: LayoutDashboard, match: (p: string) => p === '/console' },
            { href: '/console/results', label: 'Timing & Results', icon: ClipboardCheck, match: (p: string) => p.startsWith('/console/results') },
            { href: '/console/athletes', label: 'Athlete Roster', icon: Users, match: (p: string) => p.startsWith('/console/athletes') },
          ]
        : user.role === 'ATHLETE'
          ? [
              { href: '/console', label: 'Athlete Hub', icon: LayoutDashboard, match: (p: string) => p === '/console' },
              { href: '/console/races/register', label: 'Register for Races', icon: Flag, match: (p: string) => p.startsWith('/console/races') },
              { href: '/console/tickets', label: 'My QR Tickets', icon: Ticket, match: (p: string) => p.startsWith('/console/tickets') },
            ]
          : [
              { href: '/console', label: 'Fan Dashboard', icon: LayoutDashboard, match: (p: string) => p === '/console' },
              { href: '/console/tickets', label: 'My QR Tickets', icon: Ticket, match: (p: string) => p.startsWith('/console/tickets') },
            ];

  return (
    <div className="min-h-screen flex bg-[#F3F5F8]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-slate-900/40 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-60 bg-white border-r border-[#E2E8F0] flex flex-col p-4 transition-transform lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-1 mb-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#F2542D] text-white flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M4 19h16" />
                <path d="M5 15l4-8 4 5 3-4 3 7" />
              </svg>
            </span>
            <span className="font-heading font-extrabold text-2xl uppercase text-[#0E1A2B]">TrackHub</span>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-3 mb-2">Workspace</div>
        <nav className="flex-1 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active ? 'bg-[#F2542D] text-white font-semibold' : 'text-slate-600 hover:bg-slate-100 hover:text-[#0E1A2B]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="pt-3 border-t border-[#E2E8F0] space-y-1">
          <Link
            href="/"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-[#0E1A2B] transition-colors"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span>Public Catalog</span>
          </Link>
          <Link
            href="/console/profile"
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              pathname.startsWith('/console/profile') ? 'bg-[#F2542D] text-white font-semibold' : 'text-slate-600 hover:bg-slate-100 hover:text-[#0E1A2B]'
            }`}
          >
            <UserCircle className="w-4 h-4 shrink-0" />
            <span>My Profile</span>
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8F0] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700">
              <Menu className="w-4 h-4" />
            </button>
            <div className="truncate">
              <h1 className="text-xl sm:text-2xl uppercase leading-none truncate">{title}</h1>
              {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link href="/" className="inline-flex items-center justify-center gap-1.5 th-btn-outline py-1.5 px-3 text-xs whitespace-nowrap">
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xs:inline sm:inline">Public Catalog</span>
              <span className="sm:hidden">Catalog</span>
            </Link>
            <Link href="/console/profile" className="flex items-center gap-2.5 pl-3 border-l border-slate-200 hover:opacity-85">
              <div className="w-9 h-9 rounded-full bg-[#0E1A2B] text-white text-xs font-bold flex items-center justify-center">
                {user.initials}
              </div>
              <div className="hidden sm:block">
                <div className="text-xs font-semibold text-slate-900 leading-tight">{user.fullName}</div>
                <span className="th-badge th-badge-blue text-[10px] py-0 px-1.5">{user.role.replace('_', ' ')}</span>
              </div>
            </Link>
          </div>
        </header>

        <main className="p-4 sm:p-8 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto flex-1">{children}</main>
      </div>

      {/* Mobile Bottom Navigation Bar (App-like thumb navigation on phones) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 px-2 py-1.5 flex items-center justify-around">
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl min-w-[64px] text-[10px] font-semibold transition-colors ${
                active ? 'text-[#F2542D]' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[72px]">{item.label.split(' ')[0]}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl min-w-[60px] text-[10px] font-semibold text-slate-500"
        >
          <Menu className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
