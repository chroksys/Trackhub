import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { signQrToken } from '@/lib/qr';

function safeCompare(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Production Async Payment Webhook Handler (Flutterwave & Pesapal Uganda)
 * Strictly enforces cryptographic webhook secret verification for all providers,
 * validates paid amount & currency, logs WebhookEvent + AuditLog, and idempotently
 * settles PENDING Mobile Money / Card payments into exact-quantity HMAC QR tickets.
 */
export async function POST(req: Request) {
  try {
    const provider = (req.headers.get('x-trackhub-provider') || 'FLUTTERWAVE').toUpperCase();
    const isProd = process.env.NODE_ENV === 'production';

    if (provider === 'FLUTTERWAVE') {
      const flwHash = req.headers.get('verif-hash')?.trim() || '';
      const expectedHash = process.env.FLUTTERWAVE_SECRET_HASH?.trim() || (isProd ? '' : 'trackhub-flw-webhook-secret');
      if (!flwHash || !expectedHash || !safeCompare(flwHash, expectedHash)) {
        return NextResponse.json({ error: 'Invalid or missing Flutterwave webhook signature.' }, { status: 401 });
      }
    } else if (provider === 'PESAPAL') {
      const pesapalSig = req.headers.get('x-pesapal-signature')?.trim() || '';
      const expectedSig = process.env.PESAPAL_WEBHOOK_SECRET?.trim() || (isProd ? '' : 'trackhub-pesapal-webhook-secret');
      if (!pesapalSig || !expectedSig || !safeCompare(pesapalSig, expectedSig)) {
        return NextResponse.json({ error: 'Invalid or missing Pesapal webhook signature.' }, { status: 401 });
      }
    } else {
      return NextResponse.json({ error: 'Unsupported payment provider.' }, { status: 400 });
    }

    const payload = await req.json();
    const reference = String(payload.providerReference || payload.tx_ref || payload.OrderTrackingId || '').trim();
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

    // Verify amount and currency when settling a successful payment
    if (finalStatus === 'COMPLETED') {
      if (payload.amount !== undefined && Number(payload.amount) < payment.amount) {
        return NextResponse.json({ error: 'Paid amount is less than expected order total.' }, { status: 400 });
      }
      if (payload.currency && String(payload.currency).toUpperCase() !== 'UGX') {
        return NextResponse.json({ error: 'Unexpected payment currency.' }, { status: 400 });
      }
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
          const qty = Math.max(1, payment.order.quantity || 1);
          const unitPrice = Math.round(payment.amount / qty);
          const baseHolder = payment.order.holderName || 'Verified Mobile Money Holder';
          const tier = ['REGULAR', 'VIP', 'GROUP'].includes(payment.order.ticketType)
            ? payment.order.ticketType
            : 'REGULAR';

          for (let i = 0; i < qty; i++) {
            const qrToken = `TH-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
            await tx.ticket.create({
              data: {
                ticketCode: `TKT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
                orderId: payment.orderId,
                ticketType: tier,
                vestSize: payment.order.vestSize || 'M',
                price: unitPrice,
                holderName: qty === 1 ? baseHolder : `${baseHolder} (${i + 1}/${qty})`,
                qrToken,
                qrSignature: signQrToken(qrToken),
                status: 'VALID',
              },
            });
          }
        }
      } else if (payment.registrationId) {
        await tx.registration.update({
          where: { id: payment.registrationId },
          data: { status: finalStatus === 'COMPLETED' ? 'CONFIRMED' : 'CANCELLED' },
        });
      }

      await tx.auditLog.create({
        data: {
          actorEmail: `webhook:${provider.toLowerCase()}`,
          action: finalStatus === 'COMPLETED' ? 'PAYMENT_SETTLED' : 'PAYMENT_FAILED',
          entityType: 'Payment',
          entityId: payment.id,
          details: `${provider} ref ${reference} (${finalStatus}) UGX ${Math.round(payment.amount).toLocaleString('en-UG')}`,
        },
      });

      await tx.webhookEvent.update({ where: { id: webhookLog.id }, data: { processed: true } });
    });

    return NextResponse.json({ ok: true, status: finalStatus, reference });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Webhook error.' }, { status: 500 });
  }
}
