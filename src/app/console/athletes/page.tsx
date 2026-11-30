import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';

export const dynamic = 'force-dynamic';

export default async function ConsoleAthletesPage() {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER', 'REFEREE'].includes(user.role)) redirect('/console');

  const athletes = await prisma.athlete.findMany({
    include: {
      user: true,
      club: true,
      _count: { select: { registrations: true } },
    },
    orderBy: { user: { fullName: 'asc' } },
  });

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Athletes & Results"
      subtitle="Registered athletes, club memberships, and competition participation"
    >
      <div className="inline-flex bg-[#E8EDF4] p-1 rounded-xl gap-1 mb-5">
        <Link href="/console/athletes" className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white text-[#0E1A2B] shadow-sm">
          Athlete Roster ({athletes.length})
        </Link>
        <Link href="/console/results" className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#0E1A2B]">
          Timing &amp; Results
        </Link>
      </div>

      <div className="th-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Athlete</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Gender</th>
                <th className="py-3 px-4">Club</th>
                <th className="py-3 px-4">Race Entries</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {athletes.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 px-4 font-semibold text-[#0E1A2B]">{a.user.fullName}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">{a.user.email}</td>
                  <td className="py-3 px-4 text-xs">{a.gender}</td>
                  <td className="py-3 px-4"><span className="th-badge th-badge-blue">{a.club?.name || 'Independent'}</span></td>
                  <td className="py-3 px-4 font-bold">{a._count.registrations}</td>
                </tr>
              ))}
              {athletes.length === 0 && (
                <tr><td colSpan={5} className="py-10 text-center text-slate-400">No athletes registered yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </ConsoleShell>
  );
}
