import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { getAppBaseUrl, isEmailConfigured, sendPasswordResetEmail } from '@/lib/email';

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`forgot-password:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many reset requests. Please wait ${rl.retryAfterSec}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: 'Please enter your registered email address.' }, { status: 400 });
    }

    const genericMsg = 'If an active account exists for that email, a password reset link has been sent to your inbox.';
    const user = await prisma.user.findUnique({ where: { email } });
    // Always return generic success message to prevent email enumeration
    if (!user || !user.isActive) {
      return NextResponse.json({ ok: true, message: genericMsg });
    }

    const rawToken = crypto.randomBytes(16).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    await prisma.passwordResetToken.create({
      data: { email, tokenHash, expiresAt },
    });

    if (isEmailConfigured()) {
      const resetUrl = `${getAppBaseUrl(req)}/forgot-password?token=${encodeURIComponent(rawToken)}`;
      await sendPasswordResetEmail({ to: email, resetUrl, rawToken });
    }

    // H5: Never log raw reset tokens to server logs, and never return devResetToken unless explicitly opted in during local dev
    const allowDevToken =
      process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_RESET_TOKEN === 'true';

    return NextResponse.json({
      ok: true,
      message: genericMsg,
      ...(allowDevToken ? { devResetToken: rawToken } : {}),
    });
  } catch {
    return NextResponse.json({ error: 'Could not process password reset request.' }, { status: 500 });
  }
}
