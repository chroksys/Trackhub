import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { getAppBaseUrl, isEmailConfigured, sendVerificationEmail } from '@/lib/email';

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`resend-verify:${ip}`, 5, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Please wait ${rl.retryAfterSec}s before requesting another verification email.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: 'Email address is required.' }, { status: 400 });
    }

    const genericMsg = 'If an unverified account exists for that email, a fresh verification link has been sent.';
    if (!isEmailConfigured()) {
      return NextResponse.json({ error: 'Email delivery is not configured on this server yet.' }, { status: 503 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive || user.emailVerifiedAt) {
      return NextResponse.json({ ok: true, message: genericMsg });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.emailVerificationToken.create({
      data: { userId: user.id, email: user.email, tokenHash, expiresAt },
    });

    const verifyUrl = `${getAppBaseUrl(req)}/verify-email?token=${encodeURIComponent(rawToken)}`;
    await sendVerificationEmail({ to: user.email, fullName: user.fullName, verifyUrl });

    return NextResponse.json({ ok: true, message: genericMsg });
  } catch {
    return NextResponse.json({ error: 'Could not resend verification email.' }, { status: 500 });
  }
}
