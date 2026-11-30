import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';
import { AthleteRaceRegisterClient } from '@/components/AthleteRaceRegisterClient';

export const dynamic = 'force-dynamic';

export default async function AthleteRaceRegisterPage() {
  const user = await getSessionUser();
  if (!user || !['ATHLETE', 'ADMIN', 'ORGANIZER'].includes(user.role)) redirect('/console');

  const [races, myRegs] = await Promise.all([
    prisma.race.findMany({
      where: { event: { status: 'PUBLISHED' } },
      include: { event: { include: { venue: true } }, _count: { select: { registrations: true } } },
      orderBy: { startTime: 'asc' },
    }),
    user.athleteProfile
      ? prisma.registration.findMany({ where: { athleteId: user.athleteProfile.id }, select: { raceId: true } })
      : Promise.resolve([]),
  ]);

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Athlete Race Registration"
      subtitle="Enroll in published Track, Field, and Road events with automatic bib assignment"
    >
      <AthleteRaceRegisterClient
        races={races.map((r) => ({
          id: r.id,
          raceName: r.raceName,
          eventName: r.event.eventName,
          venueName: r.event.venue.name,
          discipline: r.discipline,
          category: r.category,
          distance: r.distance,
          entryFee: r.entryFee,
          startTime: r.startTime,
          spotsLeft: Math.max(0, r.maxEntries - r._count.registrations),
        }))}
        registeredIds={myRegs.map((m) => m.raceId)}
      />
    </ConsoleShell>
  );
}
