import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { getDashboardAnalytics } from '@/lib/analytics';
import { ConsoleShell } from '@/components/ConsoleShell';
import { AnalyticsChartsClient } from '@/components/AnalyticsChartsClient';

export const dynamic = 'force-dynamic';

export default async function ConsoleAnalyticsPage({ searchParams }: { searchParams: Promise<{ eventId?: string }> }) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) redirect('/console');

  const { eventId } = await searchParams;
  const orgId = user.role === 'ORGANIZER' && user.organizationId ? user.organizationId : undefined;
  const [analytics, events] = await Promise.all([
    getDashboardAnalytics(eventId || undefined, orgId),
    prisma.event.findMany({
      where: orgId ? { organizationId: orgId } : {},
      select: { id: true, eventName: true },
      orderBy: { startDateTime: 'desc' },
    }),
  ]);

  const kpis = [
    { label: 'Total Events', value: String(analytics.kpis.totalEvents), accent: 'text-[#0E1A2B]' },
    { label: 'Upcoming', value: String(analytics.kpis.upcomingEvents), accent: 'text-[#1D6FE8]' },
    { label: 'Tickets Sold', value: analytics.kpis.totalTicketsSold.toLocaleString(), accent: 'text-[#0E1A2B]' },
    { label: 'Attendance', value: analytics.kpis.totalAttendance.toLocaleString(), accent: 'text-[#0E1A2B]' },
    { label: 'Revenue (UGX)', value: Math.round(analytics.kpis.totalRevenue).toLocaleString(), accent: 'text-[#F2542D]' },
    { label: 'Athletes', value: String(analytics.kpis.totalAthletes), accent: 'text-[#0E1A2B]' },
    { label: 'Total Races', value: String(analytics.kpis.totalRaces), accent: 'text-[#0E1A2B]' },
  ];

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Analytics & Intelligence"
      subtitle="All 7 KPIs and 7 Recharts visualizations computed live from database records"
    >
      <form method="get" className="th-card p-4 mb-6 flex flex-wrap items-center gap-3">
        <span className="text-xs font-bold uppercase text-slate-500">Filter by Event:</span>
        <select name="eventId" defaultValue={eventId || ''} className="th-input text-xs py-2 max-w-sm">
          <option value="">All Platform Events</option>
          {events.map((e) => <option key={e.id} value={e.id}>{e.eventName}</option>)}
        </select>
        <button type="submit" className="th-btn-primary py-2 px-4 text-xs">Apply</button>
        <Link href={`/api/reports?type=financial&format=pdf${eventId ? `&eventId=${eventId}` : ''}`} className="th-btn-outline py-2 px-3 text-xs ml-auto">
          Export PDF
        </Link>
      </form>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
        {kpis.map((k) => (
          <div key={k.label} className="th-card p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{k.label}</div>
            <div className={`font-heading font-extrabold text-2xl mt-1 ${k.accent}`}>{k.value}</div>
          </div>
        ))}
      </div>

      <AnalyticsChartsClient charts={analytics.charts} />
    </ConsoleShell>
  );
}
