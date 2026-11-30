import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { buildSignedQrPayload, generateQrDataUrl, signQrToken } from '@/lib/qr';

export async function POST(req: Request) {
  const user = await getSessionUser();

  try {
    const body = await req.json();
    const eventId = String(body.eventId || '');
    const ticketType = ['REGULAR', 'VIP', 'GROUP'].includes(body.ticketType) ? body.ticketType : 'REGULAR';
    const quantity = Math.min(20, Math.max(1, Number(body.quantity || 1)));
    const holderName = String(body.holderName || user?.fullName || '').trim();
    const guestEmail = String(body.guestEmail || user?.email || '').trim().toLowerCase();
    const guestPhone = String(body.guestPhone || user?.phoneNumber || '').trim();

    if (!holderName) {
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
    const idempotencyKey = String(body.idempotencyKey || crypto.randomUUID());
    const simulateStatus = ['COMPLETED', 'PENDING', 'FAILED'].includes(body.simulateStatus)
      ? body.simulateStatus
      : 'COMPLETED';

    const existingPayment = await prisma.payment.findUnique({
      where: { idempotencyKey },
      include: { order: { include: { tickets: true } } },
    });
    if (existingPayment) {
      return NextResponse.json({ order: existingPayment.order, payment: existingPayment, idempotentReplay: true });
    }

    const result = await prisma.$transaction(async (tx) => {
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
      }

      const totalAmount = Math.max(0, subtotal - discount);
      const orderCode = `ORD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const orderStatus = simulateStatus === 'COMPLETED' ? 'COMPLETED' : simulateStatus === 'PENDING' ? 'PENDING' : 'CANCELLED';

      const order = await tx.order.create({
        data: {
          orderCode,
          userId: user ? user.id : null,
          guestEmail,
          guestPhone,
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
          status: simulateStatus,
          paidAt: simulateStatus === 'COMPLETED' ? new Date() : null,
        },
      });

      const tickets = [];
      if (simulateStatus === 'COMPLETED') {
        if (appliedPromoId) {
          await tx.promoCode.update({ where: { id: appliedPromoId }, data: { timesUsed: { increment: 1 } } });
        }
        for (let i = 0; i < quantity; i++) {
          const qrToken = `TH-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
          const qrSignature = signQrToken(qrToken);
          const ticketCode = `TKT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
          const t = await tx.ticket.create({
            data: {
              ticketCode,
              orderId: order.id,
              ticketType,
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
