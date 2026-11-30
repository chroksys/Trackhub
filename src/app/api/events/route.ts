import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { parseKampalaDateTime, sanitizeBannerImage } from '@/lib/validation';

export async function GET() {
  const user = await getSessionUser();
  const isAdmin = user?.role === 'ADMIN';
  const isOrganizer = user?.role === 'ORGANIZER';

  const where = isAdmin
    ? {}
    : isOrganizer
      ? user.organizationId
        ? { organizationId: user.organizationId }
        : {}
      : { status: { in: ['PUBLISHED', 'COMPLETED'] } };

  const events = await prisma.event.findMany({
    where,
    include: {
      venue: true,
      ...(isAdmin || isOrganizer ? { organization: true } : {}),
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
    const eventName = String(body.eventName || '').trim();
    const description = String(body.description || '').trim();
    if (eventName.length < 3 || description.length < 5) {
      return NextResponse.json({ error: 'Event name (3+ chars) and description are required.' }, { status: 400 });
    }

    const venue = await prisma.venue.findUnique({ where: { id: String(body.venueId || '') } });
    if (!venue) return NextResponse.json({ error: 'Selected venue not found.' }, { status: 400 });

    const ticketLimit = Math.floor(Number(body.ticketLimit));
    if (!Number.isFinite(ticketLimit) || ticketLimit <= 0) {
      return NextResponse.json({ error: 'Ticket limit must be positive.' }, { status: 400 });
    }
    if (ticketLimit > venue.capacity) {
      return NextResponse.json(
        { error: `Ticket limit (${ticketLimit.toLocaleString()}) cannot exceed venue capacity (${venue.capacity.toLocaleString()}).` },
        { status: 400 }
      );
    }

    const startDateTime = parseKampalaDateTime(String(body.startDateTime || ''));
    const regularPrice = Math.max(0, Number(body.regularPrice ?? 25000));
    const vipPrice = Math.max(0, Number(body.vipPrice ?? 75000));
    const groupPrice = Math.max(0, Number(body.groupPrice ?? 100000));

    const event = await prisma.event.create({
      data: {
        eventName,
        description,
        startDateTime,
        status: ['DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED'].includes(body.status) ? body.status : 'DRAFT',
        ticketLimit,
        venueId: venue.id,
        createdById: user.id,
        organizationId: user.organizationId || undefined,
        bannerImage: sanitizeBannerImage(body.bannerImage),
        regularPrice,
        vipPrice,
        groupPrice,
      },
      include: { venue: true },
    });

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'EVENT_CREATED',
      entityType: 'Event',
      entityId: event.id,
      details: `Created event "${event.eventName}" (${event.status}, limit ${event.ticketLimit})`,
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
    const id = String(body.id || '').trim();
    const existing = await prisma.event.findUnique({ where: { id }, include: { venue: true } });
    if (!existing) return NextResponse.json({ error: 'Event not found.' }, { status: 404 });

    // H2: Tenant scoping — Organizers can only edit events belonging to their organization
    if (user.role === 'ORGANIZER' && user.organizationId && existing.organizationId !== user.organizationId) {
      return NextResponse.json({ error: 'Forbidden: event belongs to another organization.' }, { status: 403 });
    }

    const venueId = body.venueId ? String(body.venueId) : existing.venueId;
    const venue = await prisma.venue.findUnique({ where: { id: venueId } });
    if (!venue) return NextResponse.json({ error: 'Venue not found.' }, { status: 400 });

    const ticketLimit = body.ticketLimit !== undefined ? Math.floor(Number(body.ticketLimit)) : existing.ticketLimit;
    if (!Number.isFinite(ticketLimit) || ticketLimit <= 0) {
      return NextResponse.json({ error: 'Ticket limit must be positive.' }, { status: 400 });
    }
    if (ticketLimit > venue.capacity) {
      return NextResponse.json(
        { error: `Ticket limit (${ticketLimit.toLocaleString()}) cannot exceed venue capacity (${venue.capacity.toLocaleString()}).` },
        { status: 400 }
      );
    }

    const status =
      body.status && ['DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED'].includes(body.status)
        ? body.status
        : existing.status;

    const updated = await prisma.event.update({
      where: { id },
      data: {
        eventName: body.eventName !== undefined ? String(body.eventName).trim() : existing.eventName,
        description: body.description !== undefined ? String(body.description).trim() : existing.description,
        startDateTime: body.startDateTime ? parseKampalaDateTime(String(body.startDateTime)) : existing.startDateTime,
        status,
        ticketLimit,
        venueId,
        bannerImage: body.bannerImage ? sanitizeBannerImage(body.bannerImage) : existing.bannerImage,
        regularPrice: body.regularPrice !== undefined ? Math.max(0, Number(body.regularPrice)) : existing.regularPrice,
        vipPrice: body.vipPrice !== undefined ? Math.max(0, Number(body.vipPrice)) : existing.vipPrice,
        groupPrice: body.groupPrice !== undefined ? Math.max(0, Number(body.groupPrice)) : existing.groupPrice,
      },
    });

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'EVENT_UPDATED',
      entityType: 'Event',
      entityId: updated.id,
      details: `Updated event "${updated.eventName}" (Status: ${updated.status}, Limit: ${updated.ticketLimit})`,
    });

    return NextResponse.json({ event: updated });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Update failed.' }, { status: 400 });
  }
}
