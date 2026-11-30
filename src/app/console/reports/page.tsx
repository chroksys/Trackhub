import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';

export const dynamic = 'force-dynamic';

export default async function ConsoleReportsPage({ searchParams }: { searchParams: Promise<{ type?: string; eventId?: string }> }) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) redirect('/console');

  const { type = 'financial', eventId = '' } = await searchParams;
  const events = await prisma.event.findMany({ select: { id: true, eventName: true }, orderBy: { startDateTime: 'desc' } });

  const qs = `type=${encodeURIComponent(type)}${eventId ? `&eventId=${encodeURIComponent(eventId)}` : ''}`;

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Reports & Exports"
      subtitle="Generate filterable Event, Ticket Sales, Financial, Attendance, and Performance reports in PDF & Excel"
    >
      <form method="get" className="th-card p-5 mb-6 grid sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-4">
          <label className="th-label">Report Type</label>
          <select name="type" defaultValue={type} className="th-input text-xs py-2.5">
            <option value="financial">Financial Revenue Report (Completed Only)</option>
            <option value="events">Events Summary Report</option>
            <option value="tickets">Ticket Sales Report</option>
            <option value="attendance">Gate Attendance Report</option>
            <option value="performance">Athlete Performance Report</option>
          </select>
        </div>
        <div className="sm:col-span-5">
          <label className="th-label">Filter by Event</label>
          <select name="eventId" defaultValue={eventId} className="th-input text-xs py-2.5">
            <option value="">All Platform Events</option>
            {events.map((e) => <option key={e.id} value={e.id}>{e.eventName}</option>)}
          </select>
        </div>
        <div className="sm:col-span-3">
          <button type="submit" className="th-btn-primary w-full py-2.5 text-xs">Update Filter</button>
        </div>
      </form>

      <div className="th-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-2xl uppercase mb-1">Ready to Export</h3>
          <p className="text-sm text-slate-500">All financial calculations strictly include completed payments only and reflect live database records.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href={`/api/reports?${qs}&format=pdf`} className="th-btn-navy px-5 py-2.5 text-xs">Download PDF Report</a>
          <a href={`/api/reports?${qs}&format=excel`} className="th-btn-primary px-5 py-2.5 text-xs">Download Excel (.xlsx)</a>
        </div>
      </div>
    </ConsoleShell>
  );
}
