import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  const isStaff = Boolean(user && ['ADMIN', 'ORGANIZER', 'REFEREE'].includes(user.role));

  const where =
    user?.role === 'ADMIN' || user?.role === 'REFEREE'
      ? {}
      : user?.role === 'ORGANIZER' && user.organizationId
        ? { event: { organizationId: user.organizationId } }
        : { event: { status: { in: ['PUBLISHED', 'COMPLETED'] } } };

  const races = await prisma.race.findMany({
    where,
    include: {
      event: { select: { id: true, eventName: true, status: true } },
      ...(isStaff ? { assignedReferee: { select: { id: true, fullName: true } } } : {}),
      _count: { select: { registrations: true } },
    },
    orderBy: [{ startTime: 'asc' }, { raceName: 'asc' }],
  });
  return NextResponse.json({ races });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const eventId = String(body.eventId || '').trim();
    const raceName = String(body.raceName || '').trim();
    if (!eventId || raceName.length < 2) {
      return NextResponse.json({ error: 'Event and race name are required.' }, { status: 400 });
    }

    const ev = await prisma.event.findUnique({ where: { id: eventId } });
    if (!ev) return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
    if (user.role === 'ORGANIZER' && user.organizationId && ev.organizationId !== user.organizationId) {
      return NextResponse.json({ error: 'Forbidden: event belongs to another organization.' }, { status: 403 });
    }

    const race = await prisma.race.create({
      data: {
        eventId,
        raceName,
        discipline: ['TRACK', 'FIELD', 'ROAD'].includes(body.discipline) ? body.discipline : 'TRACK',
        category: ['MEN', 'WOMEN', 'MIXED', 'YOUTH', 'MASTERS'].includes(body.category) ? body.category : 'MEN',
        distance: String(body.distance || '100m').trim(),
        entryFee: Math.max(0, Number(body.entryFee ?? 30000)),
        startTime: String(body.startTime || '14:00'),
        maxEntries: Math.max(1, Math.floor(Number(body.maxEntries ?? 32))),
        assignedRefereeId: body.assignedRefereeId || null,
      },
    });
    return NextResponse.json({ race }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create race.' }, { status: 400 });
  }
}
