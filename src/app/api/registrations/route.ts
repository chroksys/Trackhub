import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

function getAgeYears(dob: Date, refDate: Date): number {
  let age = refDate.getUTCFullYear() - dob.getUTCFullYear();
  const m = refDate.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && refDate.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ATHLETE', 'ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Only athletes can register for races.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const raceId = String(body.raceId || '').trim();
    if (!raceId) {
      return NextResponse.json({ error: 'Race ID is required.' }, { status: 400 });
    }
    const paymentMethod = ['MTN_MOMO', 'AIRTEL_MONEY', 'BANK_CARD'].includes(body.paymentMethod)
      ? body.paymentMethod
      : 'MTN_MOMO';

    let athlete = await prisma.athlete.findUnique({ where: { userId: user.id } });
    if (!athlete) {
      athlete = await prisma.athlete.create({ data: { userId: user.id, gender: 'MALE' } });
    }

    const isSandbox = process.env.PAYMENTS_SANDBOX === 'true';

    const result = await prisma.$transaction(async (tx) => {
      // H1: Row-level lock on Race to prevent concurrent over-capacity entries & bib collisions
      await tx.$queryRaw`SELECT id FROM "Race" WHERE id = ${raceId} FOR UPDATE`;

      const race = await tx.race.findUnique({ where: { id: raceId }, include: { event: true } });
      if (!race || race.event.status !== 'PUBLISHED') {
        throw new Error('Registration is only open for published events.');
      }

      // M2: Category eligibility enforcement (gender & age)
      if (race.category === 'MEN' && athlete.gender !== 'MALE') {
        throw new Error('This race category is restricted to Male athletes.');
      }
      if (race.category === 'WOMEN' && athlete.gender !== 'FEMALE') {
        throw new Error('This race category is restricted to Female athletes.');
      }
      if (athlete.dateOfBirth) {
        const ageOnEvent = getAgeYears(athlete.dateOfBirth, race.event.startDateTime);
        if (race.category === 'YOUTH' && ageOnEvent > 20) {
          throw new Error('Youth category is restricted to athletes aged 20 or under.');
        }
        if (race.category === 'MASTERS' && ageOnEvent < 40) {
          throw new Error('Masters category is restricted to athletes aged 40 or older.');
        }
      }

      const existing = await tx.registration.findUnique({
        where: { athleteId_raceId: { athleteId: athlete.id, raceId } },
      });
      if (existing) throw new Error('You are already registered for this race.');

      const activeCount = await tx.registration.count({
        where: { raceId, status: { in: ['PENDING', 'CONFIRMED'] } },
      });
      if (activeCount >= race.maxEntries) throw new Error('This race has reached maximum entries.');

      // M3: Deterministic sequential bib number (collision-free with @@unique([raceId, bibNumber]))
      const prefix = race.raceName.replace(/[^A-Z0-9]/gi, '').slice(0, 3).toUpperCase() || 'ATH';
      const totalForRace = await tx.registration.count({ where: { raceId } });
      const bibNumber = `${prefix}-${String(totalForRace + 1).padStart(3, '0')}`;

      const isImmediate = race.entryFee === 0 || isSandbox;
      const registration = await tx.registration.create({
        data: {
          athleteId: athlete.id,
          raceId,
          bibNumber,
          status: isImmediate ? 'CONFIRMED' : 'PENDING',
        },
      });

      const payment = await tx.payment.create({
        data: {
          idempotencyKey: crypto.randomUUID(),
          registrationId: registration.id,
          amount: race.entryFee,
          method: paymentMethod,
          provider: 'FLUTTERWAVE',
          providerReference: `FLW-REG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          status: isImmediate ? 'COMPLETED' : 'PENDING',
          paidAt: isImmediate ? new Date() : null,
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
    const registrationId = String(body.registrationId || '').trim();
    if (!registrationId) {
      return NextResponse.json({ error: 'Registration ID is required.' }, { status: 400 });
    }

    if (user.role === 'ORGANIZER' && user.organizationId) {
      const existing = await prisma.registration.findUnique({
        where: { id: registrationId },
        include: { race: { include: { event: { select: { organizationId: true } } } } },
      });
      if (!existing || existing.race.event.organizationId !== user.organizationId) {
        return NextResponse.json({ error: 'Forbidden: registration belongs to another organization.' }, { status: 403 });
      }
    }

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
