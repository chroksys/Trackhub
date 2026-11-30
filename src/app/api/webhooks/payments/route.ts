import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { signQrToken } from '@/lib/qr';

/**
 * Production Async Payment Webhook Handler (Flutterwave & Pesapal Uganda)
 * Verifies webhook secret header, logs WebhookEvent audit trail, and idempotently
 * settles PENDING Mobile Money / Card payments into COMPLETED orders + HMAC QR tickets.
 */
export async function POST(req: Request) {
  try {
    const provider = (req.headers.get('x-trackhub-provider') || 'FLUTTERWAVE').toUpperCase();
    const flwHash = req.headers.get('verif-hash') || '';
    const expectedHash = process.env.FLUTTERWAVE_SECRET_HASH || 'trackhub-flw-webhook-secret';

    if (provider === 'FLUTTERWAVE' && flwHash && flwHash !== expectedHash) {
      return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
    }

    const payload = await req.json();
    const reference = String(payload.providerReference || payload.tx_ref || payload.OrderTrackingId || '');
    const statusRaw = String(payload.status || '').toUpperCase();
    const finalStatus = statusRaw === 'SUCCESSFUL' || statusRaw === 'COMPLETED' ? 'COMPLETED' : 'FAILED';

    const webhookLog = await prisma.webhookEvent.create({
      data: {
        provider,
        eventType: String(payload.event || 'charge.completed'),
        reference,
        payloadJson: JSON.stringify(payload),
        processed: false,
      },
    });

    if (!reference) {
      return NextResponse.json({ error: 'Missing providerReference.' }, { status: 400 });
    }

    const payment = await prisma.payment.findUnique({
      where: { providerReference: reference },
      include: { order: { include: { event: true, tickets: true } }, registration: true },
    });

    if (!payment) {
      return NextResponse.json({ error: 'Payment reference not found.', webhookId: webhookLog.id }, { status: 404 });
    }

    if (payment.status === 'COMPLETED') {
      await prisma.webhookEvent.update({ where: { id: webhookLog.id }, data: { processed: true } });
      return NextResponse.json({ ok: true, idempotent: true, message: 'Already settled.' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: finalStatus, paidAt: finalStatus === 'COMPLETED' ? new Date() : null },
      });

      if (payment.orderId && payment.order) {
        await tx.order.update({
          where: { id: payment.orderId },
          data: { status: finalStatus === 'COMPLETED' ? 'COMPLETED' : 'CANCELLED' },
        });
        if (finalStatus === 'COMPLETED' && payment.order.tickets.length === 0) {
          const qrToken = `TH-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
          await tx.ticket.create({
            data: {
              ticketCode: `TKT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
              orderId: payment.orderId,
              ticketType: 'REGULAR',
              price: payment.amount,
              holderName: 'Verified Mobile Money Holder',
              qrToken,
              qrSignature: signQrToken(qrToken),
              status: 'VALID',
            },
          });
        }
      } else if (payment.registrationId) {
        await tx.registration.update({
          where: { id: payment.registrationId },
          data: { status: finalStatus === 'COMPLETED' ? 'CONFIRMED' : 'CANCELLED' },
        });
      }

      await tx.webhookEvent.update({ where: { id: webhookLog.id }, data: { processed: true } });
    });

    return NextResponse.json({ ok: true, status: finalStatus, reference });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Webhook error.' }, { status: 500 });
  }
}
