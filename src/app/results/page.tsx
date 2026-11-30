import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { PublicNav } from '@/components/PublicNav';
import { StippleFooter } from '@/components/StippleFooter';

export const dynamic = 'force-dynamic';

export default async function ResultsPage() {
  const [user, results] = await Promise.all([
    getSessionUser(),
    prisma.raceResult.findMany({
      include: {
        registration: {
          include: {
            athlete: { include: { user: true, club: true } },
            race: { include: { event: true } },
          },
        },
      },
      orderBy: [{ recordedAt: 'desc' }, { position: 'asc' }],
    }),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNav user={user ? { fullName: user.fullName, role: user.role } : null} />
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 flex-1">
        <span className="th-badge th-badge-blue mb-2">Verified Timing</span>
        <h1 className="text-4xl uppercase mb-6">Official Race Results &amp; Records</h1>

        <div className="th-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Pos</th>
                  <th className="py-3 px-4">Athlete</th>
                  <th className="py-3 px-4">Bib</th>
                  <th className="py-3 px-4">Club</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Race</th>
                  <th className="py-3 px-4">Mark</th>
                  <th className="py-3 px-4">Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-bold">#{r.position}</td>
                    <td className="py-3 px-4 font-semibold text-[#0E1A2B]">{r.registration.athlete.user.fullName}</td>
                    <td className="py-3 px-4 font-mono text-xs">{r.registration.bibNumber}</td>
                    <td className="py-3 px-4 text-slate-500">{r.registration.athlete.club?.name || 'Independent'}</td>
                    <td className="py-3 px-4 text-xs">{r.registration.race.event.eventName}</td>
                    <td className="py-3 px-4">{r.registration.race.raceName}</td>
                    <td className="py-3 px-4 font-bold text-[#0E1A2B]">{r.performance}</td>
                    <td className="py-3 px-4 space-x-1">
                      {r.isRecord && <span className="th-badge th-badge-orange">Record</span>}
                      {r.isPersonalBest && <span className="th-badge th-badge-blue">PB</span>}
                    </td>
                  </tr>
                ))}
                {results.length === 0 && (
                  <tr><td colSpan={8} className="py-12 text-center text-slate-400">No official race results have been recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
      <StippleFooter />
    </div>
  );
}
