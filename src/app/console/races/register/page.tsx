import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';
import { AthleteRaceRegisterClient } from '@/components/AthleteRaceRegisterClient';

export const dynamic = 'force-dynamic';

export default async function AthleteRaceRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const user = await getSessionUser();
  if (!user || !['ATHLETE', 'ADMIN', 'ORGANIZER'].includes(user.role)) redirect('/console');

  const { event: selectedEventId } = await searchParams;

  const [events, myRegs] = await Promise.all([
    prisma.event.findMany({
      where: { status: 'PUBLISHED' },
      include: {
        venue: true,
        races: {
          include: { _count: { select: { registrations: true } } },
          orderBy: [{ startTime: 'asc' }, { raceName: 'asc' }],
        },
      },
      orderBy: { startDateTime: 'asc' },
    }),
    user.athleteProfile
      ? prisma.registration.findMany({ where: { athleteId: user.athleteProfile.id }, select: { raceId: true } })
      : Promise.resolve([]),
  ]);

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Events & Race Registration"
      subtitle="Browse published competitions and enroll in Track, Field, and Road races with automatic bib assignment"
    >
      <AthleteRaceRegisterClient
        events={events.map((ev) => ({
          id: ev.id,
          eventName: ev.eventName,
          description: ev.description,
          startDateTime: ev.startDateTime.toISOString(),
          bannerImage: ev.bannerImage,
          venueName: ev.venue.name,
          venueLocation: ev.venue.location,
          races: ev.races.map((r) => ({
            id: r.id,
            raceName: r.raceName,
            discipline: r.discipline,
            category: r.category,
            distance: r.distance,
            entryFee: r.entryFee,
            startTime: r.startTime,
            maxEntries: r.maxEntries,
            spotsLeft: Math.max(0, r.maxEntries - r._count.registrations),
          })),
        }))}
        registeredIds={myRegs.map((m) => m.raceId)}
        initialEventId={selectedEventId || ''}
      />
    </ConsoleShell>
  );
}
