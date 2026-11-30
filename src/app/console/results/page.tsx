import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';
import { ResultsTimingClient } from '@/components/ResultsTimingClient';

export const dynamic = 'force-dynamic';

export default async function ConsoleResultsPage({ searchParams }: { searchParams: Promise<{ raceId?: string }> }) {
  const user = await getSessionUser();
  if (!user || !['REFEREE', 'ADMIN', 'ORGANIZER'].includes(user.role)) redirect('/console');

  const { raceId } = await searchParams;
  const races = await prisma.race.findMany({
    include: { event: true },
    orderBy: { startTime: 'asc' },
  });

  const activeRaceId = raceId || races[0]?.id || '';
  const entries = activeRaceId
    ? await prisma.registration.findMany({
        where: { raceId: activeRaceId, status: 'CONFIRMED' },
        include: { athlete: { include: { user: true, club: true } }, result: true },
        orderBy: { bibNumber: 'asc' },
      })
    : [];

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Timing & Official Results"
      subtitle="Manual referee recording & FinishLynx / Chip-Timing CSV bulk import"
    >
      <div className="inline-flex bg-[#E8EDF4] p-1 rounded-xl gap-1 mb-5">
        <Link href="/console/athletes" className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#0E1A2B]">Athlete Roster</Link>
        <Link href="/console/results" className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white text-[#0E1A2B] shadow-sm">Timing &amp; Results</Link>
      </div>

      <ResultsTimingClient
        races={races.map((r) => ({ id: r.id, label: `${r.event.eventName} — ${r.raceName} (${r.category})` }))}
        selectedRaceId={activeRaceId}
        entries={entries.map((e) => ({
          registrationId: e.id,
          bibNumber: e.bibNumber,
          heatNumber: e.heatNumber,
          laneNumber: e.laneNumber ? String(e.laneNumber) : '',
          kitCollected: e.kitCollected,
          athleteName: e.athlete.user.fullName,
          clubName: e.athlete.club?.name || 'Independent',
          position: e.result ? String(e.result.position) : '',
          performance: e.result?.performance || '',
          numericScore: e.result ? String(e.result.numericScore) : '0',
          isPersonalBest: Boolean(e.result?.isPersonalBest),
          isRecord: Boolean(e.result?.isRecord),
        }))}
      />
    </ConsoleShell>
  );
}
