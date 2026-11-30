import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';
import { CompetitionsClient } from '@/components/CompetitionsClient';

export const dynamic = 'force-dynamic';

export default async function ConsoleEventsPage() {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) redirect('/console');

  const [events, races, venues, clubs, organizations, referees] = await Promise.all([
    prisma.event.findMany({
      include: {
        venue: true,
        _count: { select: { races: true } },
        orders: { include: { tickets: { where: { status: { in: ['VALID', 'USED'] } }, select: { id: true } } } },
      },
      orderBy: { startDateTime: 'asc' },
    }),
    prisma.race.findMany({
      include: { event: true, assignedReferee: true, _count: { select: { registrations: true } } },
      orderBy: { startTime: 'asc' },
    }),
    prisma.venue.findMany({ include: { _count: { select: { events: true } } }, orderBy: { name: 'asc' } }),
    prisma.club.findMany({ include: { _count: { select: { athletes: true } } }, orderBy: { name: 'asc' } }),
    prisma.organization.findMany({ include: { _count: { select: { events: true, users: true } } }, orderBy: { name: 'asc' } }),
    prisma.user.findMany({ where: { role: 'REFEREE', isActive: true }, select: { id: true, fullName: true } }),
  ]);

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Competitions"
      subtitle="Manage events, Track/Field/Road races, venues, clubs, and organizer tenants"
    >
      <CompetitionsClient
        events={events.map((e) => ({
          id: e.id,
          eventName: e.eventName,
          description: e.description,
          startDateTime: e.startDateTime.toISOString(),
          status: e.status,
          ticketLimit: e.ticketLimit,
          venueId: e.venueId,
          venueName: e.venue.name,
          bannerImage: e.bannerImage,
          regularPrice: e.regularPrice,
          vipPrice: e.vipPrice,
          groupPrice: e.groupPrice,
          racesCount: e._count.races,
          soldCount: e.orders.reduce((s, o) => s + o.tickets.length, 0),
        }))}
        races={races.map((r) => ({
          id: r.id,
          eventId: r.eventId,
          eventName: r.event.eventName,
          raceName: r.raceName,
          discipline: r.discipline,
          category: r.category,
          distance: r.distance,
          entryFee: r.entryFee,
          startTime: r.startTime,
          maxEntries: r.maxEntries,
          entriesCount: r._count.registrations,
          refereeName: r.assignedReferee?.fullName || '',
        }))}
        venues={venues.map((v) => ({ id: v.id, name: v.name, location: v.location, capacity: v.capacity, eventsCount: v._count.events }))}
        clubs={clubs.map((c) => ({ id: c.id, name: c.name, city: c.city, athletesCount: c._count.athletes }))}
        organizations={organizations.map((o) => ({ id: o.id, name: o.name, city: o.city, eventsCount: o._count.events, usersCount: o._count.users }))}
        referees={referees}
      />
    </ConsoleShell>
  );
}
