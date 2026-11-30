import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const paymentId = String(body.paymentId || '');
    const action = String(body.action || 'refund');

    if (action === 'refund') {
      await prisma.$transaction(async (tx) => {
        const payment = await tx.payment.findUnique({ where: { id: paymentId } });
        if (!payment || payment.status !== 'COMPLETED') {
          throw new Error('Only completed payments can be refunded.');
        }
        await tx.payment.update({ where: { id: paymentId }, data: { status: 'REFUNDED' } });
        if (payment.orderId) {
          await tx.order.update({ where: { id: payment.orderId }, data: { status: 'REFUNDED' } });
          await tx.ticket.updateMany({ where: { orderId: payment.orderId }, data: { status: 'REFUNDED' } });
        } else if (payment.registrationId) {
          await tx.registration.update({ where: { id: payment.registrationId }, data: { status: 'CANCELLED' } });
        }
      });
      await logAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'PAYMENT_REFUNDED',
        entityType: 'Payment',
        entityId: paymentId,
        details: 'Cascaded refund to linked order/tickets or registration.',
      });
      return NextResponse.json({ ok: true, message: 'Payment refunded and linked order/tickets updated.' });
    }

    return NextResponse.json({ error: 'Unsupported payment action.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Refund failed.' }, { status: 400 });
  }
}
