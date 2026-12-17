import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { parseAndVerifyQrPayload } from '@/lib/qr';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

// GET /api/tickets/scan?eventId=... -> Download Offline Gate Manifest for IndexedDB/localStorage caching
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user || !['GATE_STAFF', 'ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Gate Staff authorization required.' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const eventId = searchParams.get('eventId') || undefined;
  const orgScope = user.role === 'ORGANIZER' && user.organizationId ? { organizationId: user.organizationId } : {};

  const tickets = await prisma.ticket.findMany({
    where: {
      order: {
        ...(eventId ? { eventId } : {}),
        ...(Object.keys(orgScope).length > 0 ? { event: orgScope } : {}),
      },
    },
    select: {
      id: true,
      ticketCode: true,
      holderName: true,
      ticketType: true,
      vestSize: true,
      vestCollected: true,
      qrToken: true,
      qrSignature: true,
      status: true,
      checkedInAt: true,
      order: { select: { event: { select: { id: true, eventName: true } } } },
    },
  });

  return NextResponse.json({
    syncedAt: new Date().toISOString(),
    count: tickets.length,
    manifest: tickets.map((t) => ({
      id: t.id,
      ticketCode: t.ticketCode,
      holderName: t.holderName,
      ticketType: t.ticketType,
      vestSize: t.vestSize,
      vestCollected: t.vestCollected,
      qrToken: t.qrToken,
      qrSignature: t.qrSignature,
      status: t.status,
      eventId: t.order.event.id,
      eventName: t.order.event.eventName,
    })),
  });
}

// POST /api/tickets/scan -> Atomic online check-in or offline-queue sync
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !['GATE_STAFF', 'ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ valid: false, code: 'FORBIDDEN', message: 'Only Gate Staff can scan tickets.' }, { status: 403 });
  }

  const rl = checkRateLimit(`scan:${user.id}:${getClientIp(req)}`, 90, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { valid: false, code: 'RATE_LIMITED', message: `Too many scan requests. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const body = await req.json();
  const rawQr = String(body.qrCode || '').trim();
  const expectedEventId = body.eventId ? String(body.eventId).trim() : '';
  const parsed = parseAndVerifyQrPayload(rawQr);

  if (!parsed.validFormat || !parsed.qrToken) {
    return NextResponse.json(
      { valid: false, code: 'INVALID_FORMAT', message: 'Invalid QR format. Signed payload (TOKEN.SIGNATURE) is required.' },
      { status: 400 }
    );
  }
  if (!parsed.signatureValid) {
    return NextResponse.json(
      { valid: false, code: 'FORGED_SIGNATURE', message: 'FORGED TICKET REJECTED — Cryptographic HMAC signature mismatch.' },
      { status: 400 }
    );
  }

  const ticket = await prisma.ticket.findUnique({
    where: { qrToken: parsed.qrToken },
    include: { order: { include: { event: true } }, checkedInBy: { select: { fullName: true } } },
  });

  if (!ticket) {
    return NextResponse.json({ valid: false, code: 'NOT_FOUND', message: `Ticket "${parsed.qrToken}" not found in TrackHub.` }, { status: 404 });
  }

  // Tenant scope check for organizers
  if (user.role === 'ORGANIZER' && user.organizationId && ticket.order.event.organizationId !== user.organizationId) {
    return NextResponse.json(
      { valid: false, code: 'FORBIDDEN_EVENT', message: 'This ticket belongs to a different organization.' },
      { status: 403 }
    );
  }

  // H7: Cross-event check when gate staff has selected a specific event
  if (expectedEventId && ticket.order.eventId !== expectedEventId) {
    return NextResponse.json(
      {
        valid: false,
        code: 'WRONG_EVENT',
        message: `WRONG EVENT — This pass is for "${ticket.order.event.eventName}", not the currently selected event.`,
      },
      { status: 400 }
    );
  }

  if (ticket.status === 'USED') {
    return NextResponse.json(
      {
        valid: false,
        code: 'ALREADY_USED',
        message: `DUPLICATE SCAN REJECTED — Already checked in by ${ticket.checkedInBy?.fullName || 'Gate Staff'}.`,
        ticket: {
          id: ticket.id,
          ticketCode: ticket.ticketCode,
          holderName: ticket.holderName,
          ticketType: ticket.ticketType,
          vestSize: ticket.vestSize,
          vestCollected: ticket.vestCollected,
          eventId: ticket.order.eventId,
          eventName: ticket.order.event.eventName,
        },
      },
      { status: 409 }
    );
  }

  if (ticket.status !== 'VALID' || ticket.order.status !== 'COMPLETED' || ticket.order.event.status === 'CANCELLED') {
    return NextResponse.json(
      { valid: false, code: 'INVALID_STATUS', message: `Ticket is ${ticket.status} and cannot be admitted.` },
      { status: 400 }
    );
  }

  // Atomic conditional update (prevents simultaneous double check-ins)
  const checkInTime = body.offlineCheckedInAt ? new Date(body.offlineCheckedInAt) : new Date();
  const updated = await prisma.ticket.updateMany({
    where: { id: ticket.id, status: 'VALID' },
    data: { status: 'USED', checkedInAt: checkInTime, checkedInById: user.id },
  });

  if (updated.count === 0) {
    return NextResponse.json(
      { valid: false, code: 'ALREADY_USED', message: 'DUPLICATE SCAN REJECTED — Ticket was just checked in.' },
      { status: 409 }
    );
  }

  return NextResponse.json({
    valid: true,
    code: 'CHECKED_IN',
    message: 'ACCESS GRANTED — HMAC signature verified and ticket checked in.',
    ticket: {
      id: ticket.id,
      ticketCode: ticket.ticketCode,
      holderName: ticket.holderName,
      ticketType: ticket.ticketType,
      vestSize: ticket.vestSize,
      vestCollected: ticket.vestCollected,
      eventId: ticket.order.eventId,
      eventName: ticket.order.event.eventName,
      checkedInAt: checkInTime.toISOString(),
      checkedInBy: user.fullName,
    },
  });
}

// PATCH /api/tickets/scan -> Step 2 after QR scan: confirm holder & hand over running vest (deducts 1 from inventory stock)
export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !['GATE_STAFF', 'ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Gate Staff authorization required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const ticketId = String(body.ticketId || '').trim();
    const requestedSize = String(body.vestSize || '').trim().toUpperCase();
    const validSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

    if (!ticketId) {
      return NextResponse.json({ error: 'Ticket ID is required.' }, { status: 400 });
    }
    if (!validSizes.includes(requestedSize)) {
      return NextResponse.json({ error: 'Please select a valid running vest size (XS–XXL).' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Ticket" WHERE id = ${ticketId} FOR UPDATE`;
      const ticket = await tx.ticket.findUnique({
        where: { id: ticketId },
        include: { order: { include: { event: true } } },
      });

      if (!ticket) {
        throw new Error('Ticket not found.');
      }
      if (user.role === 'ORGANIZER' && user.organizationId && ticket.order.event.organizationId !== user.organizationId) {
        throw new Error('Forbidden: ticket belongs to another organization.');
      }
      if (ticket.vestCollected) {
        throw new Error(`Running vest (Size ${ticket.vestSize}) was already collected for ${ticket.holderName}.`);
      }

      // Look up matching running vest stock (prefer event-specific, fall back to general stock)
      const candidates = await tx.inventoryItem.findMany({
        where: {
          category: 'VEST',
          size: requestedSize,
          OR: [{ eventId: ticket.order.eventId }, { eventId: null }],
        },
        orderBy: [{ eventId: 'desc' }, { quantityAvailable: 'desc' }],
      });

      let updatedInventory: { id: string; sku: string; quantityAvailable: number } | null = null;

      if (candidates.length > 0) {
        const chosen = candidates.find((c) => c.quantityAvailable > 0);
        if (!chosen) {
          throw new Error(
            `Running vest size ${requestedSize} is OUT OF STOCK (0 remaining). Choose another size or restock in Inventory.`
          );
        }

        await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id = ${chosen.id} FOR UPDATE`;
        const fresh = await tx.inventoryItem.findUnique({ where: { id: chosen.id } });
        if (!fresh || fresh.quantityAvailable < 1) {
          throw new Error(`Running vest size ${requestedSize} just ran out of stock.`);
        }

        const dec = await tx.inventoryItem.update({
          where: { id: fresh.id },
          data: {
            quantityAvailable: { decrement: 1 },
            quantityIssued: { increment: 1 },
          },
        });

        await tx.inventoryMovement.create({
          data: {
            itemId: fresh.id,
            ticketId: ticket.id,
            type: 'ISSUE',
            quantityDelta: -1,
            reason: `Gate QR handover — ${ticket.holderName} (${ticket.ticketCode})`,
            performedById: user.id,
          },
        });

        updatedInventory = { id: dec.id, sku: dec.sku, quantityAvailable: dec.quantityAvailable };
      }

      const updatedTicket = await tx.ticket.update({
        where: { id: ticket.id },
        data: {
          vestSize: requestedSize,
          vestCollected: true,
          vestCollectedAt: new Date(),
          vestIssuedById: user.id,
        },
      });

      return { ticket: updatedTicket, inventory: updatedInventory };
    });

    return NextResponse.json({
      ok: true,
      message: result.inventory
        ? `Vest Size ${result.ticket.vestSize} issued to ${result.ticket.holderName}. Stock updated (${result.inventory.quantityAvailable} left).`
        : `Vest Size ${result.ticket.vestSize} marked as issued to ${result.ticket.holderName} (add vest SKUs in Inventory to track stock).`,
      ticket: {
        id: result.ticket.id,
        ticketCode: result.ticket.ticketCode,
        holderName: result.ticket.holderName,
        vestSize: result.ticket.vestSize,
        vestCollected: result.ticket.vestCollected,
      },
      inventory: result.inventory,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Could not issue running vest.' }, { status: 400 });
  }
}
