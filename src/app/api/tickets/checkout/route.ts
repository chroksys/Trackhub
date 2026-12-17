import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { buildSignedQrPayload, generateQrDataUrl, signQrToken } from '@/lib/qr';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`checkout:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many checkout attempts. Try again in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const user = await getSessionUser();

  try {
    const body = await req.json();
    const eventId = String(body.eventId || '').trim();
    if (!eventId) {
      return NextResponse.json({ error: 'Event ID is required.' }, { status: 400 });
    }

    const ticketType = ['REGULAR', 'VIP', 'GROUP'].includes(body.ticketType) ? body.ticketType : 'REGULAR';
    const vestSize = ['XS', 'S', 'M', 'L', 'XL', 'XXL'].includes(String(body.vestSize || '').toUpperCase())
      ? String(body.vestSize).toUpperCase()
      : 'M';
    const quantity = Math.min(20, Math.max(1, Math.floor(Number(body.quantity || 1))));
    const holderName = String(body.holderName || user?.fullName || '').trim();
    const guestEmail = String(body.guestEmail || user?.email || '').trim().toLowerCase();
    const guestPhone = String(body.guestPhone || user?.phoneNumber || '').trim();

    if (!holderName || holderName.length < 2) {
      return NextResponse.json({ error: 'Ticket holder name is required.' }, { status: 400 });
    }
    if (!user && (!guestEmail || !guestPhone)) {
      return NextResponse.json({ error: 'Guest checkout requires email and phone number for ticket delivery.' }, { status: 400 });
    }

    const promoCodeRaw = String(body.promoCode || '').trim().toUpperCase();
    const paymentMethod = ['MTN_MOMO', 'AIRTEL_MONEY', 'BANK_CARD'].includes(body.paymentMethod)
      ? body.paymentMethod
      : 'MTN_MOMO';
    const paymentProvider = body.paymentProvider === 'PESAPAL' ? 'PESAPAL' : 'FLUTTERWAVE';
    const idempotencyKey = String(body.idempotencyKey || crypto.randomUUID()).trim();

    // C2: Never allow client-controlled simulateStatus to mint tickets unless PAYMENTS_SANDBOX=true
    const isSandbox = process.env.PAYMENTS_SANDBOX === 'true';
    const requestedStatus = ['COMPLETED', 'PENDING', 'FAILED'].includes(body.simulateStatus)
      ? body.simulateStatus
      : 'COMPLETED';
    const effectiveStatus = isSandbox ? requestedStatus : 'PENDING';

    const existingPayment = await prisma.payment.findUnique({
      where: { idempotencyKey },
      include: { order: { include: { tickets: true } } },
    });
    if (existingPayment) {
      const replayTickets = await Promise.all(
        (existingPayment.order?.tickets || []).map(async (t) => {
          const signedPayload = buildSignedQrPayload(t.qrToken, t.qrSignature);
          return {
            ...t,
            signedPayload,
            qrDataUrl: await generateQrDataUrl(signedPayload),
            pdfUrl: `/api/tickets/${t.id}/pdf?token=${encodeURIComponent(t.qrToken)}`,
          };
        })
      );
      return NextResponse.json({
        order: existingPayment.order,
        payment: existingPayment,
        tickets: replayTickets,
        idempotentReplay: true,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      // H1: Row-level lock on Event to prevent concurrent overselling race conditions
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;

      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event || event.status !== 'PUBLISHED') {
        throw new Error('Tickets can only be purchased for published events.');
      }

      const soldCount = await tx.ticket.count({
        where: { order: { eventId }, status: { in: ['VALID', 'USED'] } },
      });
      if (soldCount + quantity > event.ticketLimit) {
        throw new Error(`Only ${Math.max(0, event.ticketLimit - soldCount)} ticket(s) remaining for this event.`);
      }

      const unitPrice =
        ticketType === 'VIP' ? event.vipPrice : ticketType === 'GROUP' ? event.groupPrice : event.regularPrice;
      const subtotal = unitPrice * quantity;
      let discount = 0;
      let appliedPromoId: string | null = null;
      let appliedPromoCode = '';

      if (promoCodeRaw) {
        const promo = await tx.promoCode.findUnique({ where: { code: promoCodeRaw } });
        const now = new Date();
        if (!promo || !promo.isActive || now < promo.validFrom || now > promo.validUntil || promo.timesUsed >= promo.maxUses) {
          throw new Error('Promotional code is invalid, inactive, or expired.');
        }
        discount =
          promo.discountType === 'PERCENT'
            ? Math.round((subtotal * promo.discountValue) / 100)
            : Math.min(subtotal, promo.discountValue);
        appliedPromoId = promo.id;
        appliedPromoCode = promo.code;

        // M6: Atomic conditional increment to prevent promo over-redemption under concurrency
        if (effectiveStatus !== 'FAILED') {
          const updatedPromo = await tx.promoCode.updateMany({
            where: { id: promo.id, isActive: true, timesUsed: { lt: promo.maxUses } },
            data: { timesUsed: { increment: 1 } },
          });
          if (updatedPromo.count === 0) {
            throw new Error('Promotional code usage limit has been reached.');
          }
        }
      }

      const totalAmount = Math.max(0, subtotal - discount);
      // Free (UGX 0) orders settle immediately; paid orders follow effectiveStatus
      const finalPaymentStatus = totalAmount === 0 && effectiveStatus !== 'FAILED' ? 'COMPLETED' : effectiveStatus;
      const orderCode = `ORD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const orderStatus =
        finalPaymentStatus === 'COMPLETED' ? 'COMPLETED' : finalPaymentStatus === 'PENDING' ? 'PENDING' : 'CANCELLED';

      const order = await tx.order.create({
        data: {
          orderCode,
          userId: user ? user.id : null,
          guestEmail,
          guestPhone,
          holderName,
          ticketType,
          vestSize,
          quantity,
          eventId,
          promoCode: appliedPromoCode,
          subtotal,
          discount,
          totalAmount,
          status: orderStatus,
        },
      });

      const payment = await tx.payment.create({
        data: {
          idempotencyKey,
          orderId: order.id,
          amount: totalAmount,
          method: paymentMethod,
          provider: paymentProvider,
          providerReference: `${paymentProvider.slice(0, 3)}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
          status: finalPaymentStatus,
          paidAt: finalPaymentStatus === 'COMPLETED' ? new Date() : null,
        },
      });

      const tickets = [];
      if (finalPaymentStatus === 'COMPLETED') {
        for (let i = 0; i < quantity; i++) {
          const qrToken = `TH-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
          const qrSignature = signQrToken(qrToken);
          const ticketCode = `TKT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
          const t = await tx.ticket.create({
            data: {
              ticketCode,
              orderId: order.id,
              ticketType,
              vestSize,
              price: unitPrice,
              holderName: quantity === 1 ? holderName : `${holderName} (${i + 1}/${quantity})`,
              qrToken,
              qrSignature,
              status: 'VALID',
            },
          });
          tickets.push(t);
        }
      }

      void appliedPromoId;
      return { order, payment, tickets };
    });

    const ticketsWithQr = await Promise.all(
      result.tickets.map(async (t) => {
        const signedPayload = buildSignedQrPayload(t.qrToken, t.qrSignature);
        return {
          ...t,
          signedPayload,
          qrDataUrl: await generateQrDataUrl(signedPayload),
          pdfUrl: `/api/tickets/${t.id}/pdf?token=${encodeURIComponent(t.qrToken)}`,
        };
      })
    );

    return NextResponse.json({ order: result.order, payment: result.payment, tickets: ticketsWithQr }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Checkout failed.' }, { status: 400 });
  }
}
