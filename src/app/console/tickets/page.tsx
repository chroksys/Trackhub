import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { buildSignedQrPayload, generateQrDataUrl } from '@/lib/qr';
import { ConsoleShell } from '@/components/ConsoleShell';
import { TicketingSalesClient } from '@/components/TicketingSalesClient';

export const dynamic = 'force-dynamic';

export default async function ConsoleTicketsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const isAdmin = user.role === 'ADMIN' || user.role === 'ORGANIZER';

  const [ticketsRaw, ordersRaw, paymentsRaw, webhooksRaw, nextEvent] = await Promise.all([
    prisma.ticket.findMany({
      where: isAdmin ? {} : { order: { userId: user.id } },
      include: { order: { include: { event: true } } },
      orderBy: { id: 'desc' },
      take: 30,
    }),
    prisma.order.findMany({
      where: isAdmin ? {} : { userId: user.id },
      include: { user: true, event: true },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    isAdmin
      ? prisma.payment.findMany({
          include: { order: true, registration: true },
          orderBy: { createdAt: 'desc' },
          take: 40,
        })
      : Promise.resolve([]),
    isAdmin ? prisma.webhookEvent.findMany({ orderBy: { receivedAt: 'desc' }, take: 25 }) : Promise.resolve([]),
    prisma.event.findFirst({
      where: { status: 'PUBLISHED' },
      orderBy: { startDateTime: 'asc' },
      include: {
        venue: true,
        organization: true,
        createdBy: { select: { fullName: true } },
      },
    }),
  ]);

  const demoPayload = 'TH-DEMO0001.SAMPLE-PREVIEW-NOT-VALID-FOR-GATE';
  const demoTicket = {
    ticketCode: 'TKT-DEMO01',
    holderName: user.fullName,
    ticketType: 'VIP',
    price: nextEvent?.vipPrice ?? nextEvent?.regularPrice ?? 75000,
    eventName: nextEvent?.eventName || 'Kampala Athletics Grand Prix',
    eventDate: (nextEvent?.startDateTime ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)).toISOString(),
    bannerImage: nextEvent?.bannerImage || '/images/pexels-ansey-30144519.webp',
    venueName: nextEvent?.venue?.name || 'Mandela National Stadium (Namboole)',
    venueLocation: nextEvent?.venue?.location || 'Kampala, Uganda',
    hostName: nextEvent?.organization?.name || nextEvent?.createdBy?.fullName || 'Uganda Athletics Federation',
    hostContact: nextEvent?.organization?.contactEmail || 'events@trackhub.ug',
    signedPayload: demoPayload,
    qrDataUrl: await generateQrDataUrl(demoPayload),
  };

  const tickets = await Promise.all(
    ticketsRaw.map(async (t) => {
      const signedPayload = buildSignedQrPayload(t.qrToken, t.qrSignature);
      return {
        id: t.id,
        ticketCode: t.ticketCode,
        holderName: t.holderName,
        ticketType: t.ticketType,
        vestSize: t.vestSize,
        vestCollected: t.vestCollected,
        price: t.price,
        status: t.status,
        eventName: t.order.event.eventName,
        signedPayload,
        qrDataUrl: await generateQrDataUrl(signedPayload),
      };
    })
  );

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Ticketing & Sales"
      subtitle="HMAC-signed QR passes, orders, Uganda mobile money payments, refunds & webhooks"
    >
      <TicketingSalesClient
        isAdmin={isAdmin}
        demoTicket={demoTicket}
        tickets={tickets}
        orders={ordersRaw.map((o) => ({
          id: o.id,
          orderCode: o.orderCode,
          buyerName: o.user?.fullName || o.guestEmail || 'Guest Fan',
          eventName: o.event.eventName,
          promoCode: o.promoCode,
          subtotal: o.subtotal,
          discount: o.discount,
          totalAmount: o.totalAmount,
          status: o.status,
          createdAt: o.createdAt.toISOString(),
        }))}
        payments={paymentsRaw.map((p) => ({
          id: p.id,
          providerReference: p.providerReference,
          source: p.order ? p.order.orderCode : `BIB #${p.registration?.bibNumber || ''}`,
          method: p.method,
          provider: p.provider,
          amount: p.amount,
          status: p.status,
          paidAt: p.paidAt ? p.paidAt.toISOString() : '-',
        }))}
        webhooks={webhooksRaw.map((w) => ({
          id: w.id,
          provider: w.provider,
          eventType: w.eventType,
          reference: w.reference,
          processed: w.processed,
          receivedAt: w.receivedAt.toISOString().slice(0, 19).replace('T', ' '),
        }))}
      />
    </ConsoleShell>
  );
}
