import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ATHLETE', 'ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Only athletes can register for races.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const raceId = String(body.raceId || '');
    const paymentMethod = ['MTN_MOMO', 'AIRTEL_MONEY', 'BANK_CARD'].includes(body.paymentMethod)
      ? body.paymentMethod
      : 'MTN_MOMO';

    let athlete = await prisma.athlete.findUnique({ where: { userId: user.id } });
    if (!athlete) {
      athlete = await prisma.athlete.create({ data: { userId: user.id, gender: 'MALE' } });
    }

    const result = await prisma.$transaction(async (tx) => {
      const race = await tx.race.findUnique({ where: { id: raceId }, include: { event: true } });
      if (!race || race.event.status !== 'PUBLISHED') {
        throw new Error('Registration is only open for published events.');
      }

      const existing = await tx.registration.findUnique({
        where: { athleteId_raceId: { athleteId: athlete.id, raceId } },
      });
      if (existing) throw new Error('You are already registered for this race.');

      const activeCount = await tx.registration.count({
        where: { raceId, status: { in: ['PENDING', 'CONFIRMED'] } },
      });
      if (activeCount >= race.maxEntries) throw new Error('This race has reached maximum entries.');

      const bibNumber = `${Math.floor(100 + Math.random() * 800)}${activeCount + 1}`;
      const registration = await tx.registration.create({
        data: { athleteId: athlete.id, raceId, bibNumber, status: 'CONFIRMED' },
      });

      const payment = await tx.payment.create({
        data: {
          idempotencyKey: crypto.randomUUID(),
          registrationId: registration.id,
          amount: race.entryFee,
          method: paymentMethod,
          provider: 'FLUTTERWAVE',
          providerReference: `FLW-REG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          status: 'COMPLETED',
          paidAt: new Date(),
        },
      });

      return { registration, payment };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Registration failed.' }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER', 'REFEREE'].includes(user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const registrationId = String(body.registrationId || '');
    const data: Record<string, unknown> = {};
    if (body.heatNumber !== undefined) data.heatNumber = Math.max(1, Number(body.heatNumber) || 1);
    if (body.laneNumber !== undefined) data.laneNumber = body.laneNumber ? Math.max(1, Number(body.laneNumber)) : null;
    if (body.kitCollected !== undefined) {
      data.kitCollected = Boolean(body.kitCollected);
      data.kitCollectedAt = body.kitCollected ? new Date() : null;
    }

    const updated = await prisma.registration.update({ where: { id: registrationId }, data });
    return NextResponse.json({ registration: updated });
  } catch {
    return NextResponse.json({ error: 'Could not update heat/lane/kit status.' }, { status: 400 });
  }
}
