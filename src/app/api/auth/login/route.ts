import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createSessionCookie, verifyPassword, UserRole } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { isEmailConfigured } from '@/lib/email';

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`login:${ip}`, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many sign-in attempts. Please wait ${rl.retryAfterSec}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json({ error: 'Invalid email address or password.' }, { status: 401 });
    }
    if (!user.isActive) {
      return NextResponse.json({ error: 'Account is deactivated. Contact an administrator.' }, { status: 403 });
    }
    if (isEmailConfigured() && !user.emailVerifiedAt && user.role !== 'ADMIN') {
      return NextResponse.json(
        {
          error: 'Please verify your email address before signing in. Check your inbox or request a new verification link.',
          code: 'EMAIL_NOT_VERIFIED',
          email: user.email,
        },
        { status: 403 }
      );
    }

    await createSessionCookie({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
      sessionVersion: user.sessionVersion,
    });

    return NextResponse.json({
      user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error('[TrackHub Login Error]', (err as Error).message);
    return NextResponse.json({ error: 'Authentication failed.' }, { status: 500 });
  }
}
