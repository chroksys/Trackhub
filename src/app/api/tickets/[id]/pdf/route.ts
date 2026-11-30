import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { generateTicketPdfBytes } from '@/lib/reports';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  const { searchParams } = new URL(req.url);
  const qrTokenParam = searchParams.get('token') || '';

  const { id } = await context.params;
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: { order: { include: { event: { include: { venue: true } } } } },
  });
  if (!ticket) return NextResponse.json({ error: 'Ticket not found.' }, { status: 404 });

  const isGuestOwner = Boolean(qrTokenParam && qrTokenParam === ticket.qrToken);
  const isAccountOwner = Boolean(
    user &&
      (ticket.order.userId === user.id ||
        user.role === 'ADMIN' ||
        (user.role === 'ORGANIZER' &&
          (!user.organizationId || ticket.order.event.organizationId === user.organizationId)))
  );

  if (!isGuestOwner && !isAccountOwner) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const bytes = await generateTicketPdfBytes({
    ticketCode: ticket.ticketCode,
    holderName: ticket.holderName,
    ticketType: ticket.ticketType,
    price: ticket.price,
    qrToken: ticket.qrToken,
    qrSignature: ticket.qrSignature,
    status: ticket.status,
    eventName: ticket.order.event.eventName,
    venueName: ticket.order.event.venue.name,
    venueLocation: ticket.order.event.venue.location,
    startDateTime: ticket.order.event.startDateTime,
  });

  return new NextResponse(Buffer.from(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="TrackHub_${ticket.ticketCode}.pdf"`,
    },
  });
}
