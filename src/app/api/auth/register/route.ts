import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createSessionCookie, hashPassword, UserRole } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { getAppBaseUrl, isEmailConfigured, sendVerificationEmail } from '@/lib/email';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

    if (!fullName || !EMAIL_RE.test(email) || password.length < 8) {
      return NextResponse.json(
        { error: 'Full name, a valid real email address, and a password of at least 8 characters are required.' },
        { status: 400 }
      );
    }

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const emailEnabled = isEmailConfigured();
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        phoneNumber,
        passwordHash,
        role,
        emailVerifiedAt: emailEnabled ? null : new Date(),
        ...(role === 'ATHLETE' ? { athleteProfile: { create: { gender: 'MALE' } } } : {}),
      },
    });

    if (emailEnabled) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      await prisma.emailVerificationToken.create({
        data: { userId: user.id, email: user.email, tokenHash, expiresAt },
      });

      const verifyUrl = `${getAppBaseUrl(req)}/verify-email?token=${encodeURIComponent(rawToken)}`;
      const emailRes = await sendVerificationEmail({
        to: user.email,
        fullName: user.fullName,
        verifyUrl,
      });

      return NextResponse.json(
        {
          requiresVerification: true,
          emailSent: emailRes.sent,
          email: user.email,
          message: emailRes.sent
            ? `Verification email sent to ${user.email}. Please check your inbox and click the link to activate your account.`
            : `Account created, but we could not deliver the verification email right now. Please try "Resend Verification" on the login page.`,
        },
        { status: 201 }
      );
    }

    await createSessionCookie({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role,
      sessionVersion: user.sessionVersion,
    });

    return NextResponse.json(
      {
        requiresVerification: false,
        user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Registration failed.' }, { status: 500 });
  }
}
