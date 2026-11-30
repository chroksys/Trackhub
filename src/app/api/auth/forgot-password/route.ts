import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: 'Please enter your registered email address.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    // Always return generic success message to prevent email enumeration
    if (!user || !user.isActive) {
      return NextResponse.json({
        ok: true,
        message: 'If an active account exists for that email, a password reset code has been generated.',
      });
    }

    const rawToken = crypto.randomBytes(16).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    await prisma.passwordResetToken.create({
      data: { email, tokenHash, expiresAt },
    });

    console.log(`[TrackHub Password Reset] Email: ${email} | Token: ${rawToken}`);

    return NextResponse.json({
      ok: true,
      message: 'Password reset token generated (valid for 30 minutes).',
      // In local dev without SMTP, expose token for immediate testing
      ...(process.env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {}),
    });
  } catch {
    return NextResponse.json({ error: 'Could not process password reset request.' }, { status: 500 });
  }
}
