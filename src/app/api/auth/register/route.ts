import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createSessionCookie, hashPassword, UserRole } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many registration attempts. Please wait ${rl.retryAfterSec}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phoneNumber = String(body.phoneNumber || '').trim();
    const password = String(body.password || '');
    const role: UserRole = body.role === 'ATHLETE' ? 'ATHLETE' : 'FAN';

    if (!fullName || !email || password.length < 8) {
      return NextResponse.json(
        { error: 'Full name, valid email, and a password of at least 8 characters are required.' },
        { status: 400 }
      );
    }

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        phoneNumber,
        passwordHash,
        role,
        ...(role === 'ATHLETE' ? { athleteProfile: { create: { gender: 'MALE' } } } : {}),
      },
    });

    await createSessionCookie({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role,
      sessionVersion: user.sessionVersion,
    });

    return NextResponse.json({ user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Registration failed.' }, { status: 500 });
  }
}
