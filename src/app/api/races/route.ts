import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const races = await prisma.race.findMany({
    include: {
      event: { select: { id: true, eventName: true, status: true } },
      assignedReferee: { select: { id: true, fullName: true } },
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
    const race = await prisma.race.create({
      data: {
        eventId: String(body.eventId),
        raceName: String(body.raceName || '').trim(),
        discipline: ['TRACK', 'FIELD', 'ROAD'].includes(body.discipline) ? body.discipline : 'TRACK',
        category: ['MEN', 'WOMEN', 'MIXED', 'YOUTH', 'MASTERS'].includes(body.category) ? body.category : 'MEN',
        distance: String(body.distance || '100m').trim(),
        entryFee: Math.max(0, Number(body.entryFee ?? 30000)),
        startTime: String(body.startTime || '14:00'),
        maxEntries: Math.max(1, Number(body.maxEntries ?? 32)),
        assignedRefereeId: body.assignedRefereeId || null,
      },
    });
    return NextResponse.json({ race }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create race.' }, { status: 400 });
  }
}
