import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const events = await prisma.event.findMany({
    include: {
      venue: true,
      organization: true,
      _count: { select: { races: true, orders: true } },
    },
    orderBy: { startDateTime: 'asc' },
  });
  return NextResponse.json({ events });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const venue = await prisma.venue.findUnique({ where: { id: String(body.venueId || '') } });
    if (!venue) return NextResponse.json({ error: 'Selected venue not found.' }, { status: 400 });

    const ticketLimit = Number(body.ticketLimit);
    if (!Number.isFinite(ticketLimit) || ticketLimit <= 0) {
      return NextResponse.json({ error: 'Ticket limit must be positive.' }, { status: 400 });
    }
    if (ticketLimit > venue.capacity) {
      return NextResponse.json(
        { error: `Ticket limit (${ticketLimit.toLocaleString()}) cannot exceed venue capacity (${venue.capacity.toLocaleString()}).` },
        { status: 400 }
      );
    }

    const event = await prisma.event.create({
      data: {
        eventName: String(body.eventName || '').trim(),
        description: String(body.description || '').trim(),
        startDateTime: new Date(body.startDateTime),
        status: ['DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED'].includes(body.status) ? body.status : 'DRAFT',
        ticketLimit,
        venueId: venue.id,
        createdById: user.id,
        organizationId: user.organizationId || undefined,
        bannerImage: String(body.bannerImage || '/images/pexels-ansey-30144519.webp'),
        regularPrice: Number(body.regularPrice ?? 25000),
        vipPrice: Number(body.vipPrice ?? 75000),
        groupPrice: Number(body.groupPrice ?? 100000),
      },
      include: { venue: true },
    });

    return NextResponse.json({ event }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Failed to create event.' }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const id = String(body.id || '');
    const existing = await prisma.event.findUnique({ where: { id }, include: { venue: true } });
    if (!existing) return NextResponse.json({ error: 'Event not found.' }, { status: 404 });

    const venueId = body.venueId ? String(body.venueId) : existing.venueId;
    const venue = await prisma.venue.findUnique({ where: { id: venueId } });
    if (!venue) return NextResponse.json({ error: 'Venue not found.' }, { status: 400 });

    const ticketLimit = body.ticketLimit !== undefined ? Number(body.ticketLimit) : existing.ticketLimit;
    if (ticketLimit > venue.capacity) {
      return NextResponse.json(
        { error: `Ticket limit (${ticketLimit.toLocaleString()}) cannot exceed venue capacity (${venue.capacity.toLocaleString()}).` },
        { status: 400 }
      );
    }

    const updated = await prisma.event.update({
      where: { id },
      data: {
        eventName: body.eventName !== undefined ? String(body.eventName).trim() : existing.eventName,
        description: body.description !== undefined ? String(body.description).trim() : existing.description,
        startDateTime: body.startDateTime ? new Date(body.startDateTime) : existing.startDateTime,
        status: body.status || existing.status,
        ticketLimit,
        venueId,
        bannerImage: body.bannerImage || existing.bannerImage,
        regularPrice: body.regularPrice !== undefined ? Number(body.regularPrice) : existing.regularPrice,
        vipPrice: body.vipPrice !== undefined ? Number(body.vipPrice) : existing.vipPrice,
        groupPrice: body.groupPrice !== undefined ? Number(body.groupPrice) : existing.groupPrice,
      },
    });
    return NextResponse.json({ event: updated });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Update failed.' }, { status: 400 });
  }
}
