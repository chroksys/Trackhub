import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`reset-password:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many reset attempts. Please wait ${rl.retryAfterSec}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const token = String(body.token || '').trim();
    const newPassword = String(body.newPassword || '');

    if (!token || newPassword.length < 8) {
      return NextResponse.json(
        { error: 'Reset token and a new password of at least 8 characters are required.' },
        { status: 400 }
      );
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      return NextResponse.json({ error: 'Reset token is invalid or has expired.' }, { status: 400 });
    }

    const passwordHash = await hashPassword(newPassword);

    // M12: Increment sessionVersion to immediately invalidate all existing JWT sessions for this account
    await prisma.$transaction([
      prisma.user.update({
        where: { email: record.email },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      }),
      prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);

    return NextResponse.json({ ok: true, message: 'Password updated successfully. All prior sessions have been signed out.' });
  } catch {
    return NextResponse.json({ error: 'Failed to reset password.' }, { status: 500 });
  }
}
