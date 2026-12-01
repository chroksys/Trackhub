import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createSessionCookie, hashPassword, UserRole } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`accept-invite:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many attempts. Try again in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const token = String(body.token || '').trim();
    const fullName = String(body.fullName || '').trim();
    const phoneNumber = String(body.phoneNumber || '').trim();
    const password = String(body.password || '');

    if (!token || !fullName || password.length < 8) {
      return NextResponse.json(
        { error: 'Invitation token, full name, and a password of at least 8 characters are required.' },
        { status: 400 }
      );
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const invite = await prisma.staffInvite.findUnique({ where: { tokenHash } });
    if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
      return NextResponse.json({ error: 'This invitation link is invalid or has expired.' }, { status: 400 });
    }

    const passwordHash = await hashPassword(password);

    const acceptedUser = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email: invite.email } });
      let savedUser;

      if (existing) {
        savedUser = await tx.user.update({
          where: { id: existing.id },
          data: {
            fullName,
            phoneNumber: phoneNumber || existing.phoneNumber,
            passwordHash,
            role: invite.role,
            organizationId: invite.organizationId || existing.organizationId,
            isActive: true,
            emailVerifiedAt: new Date(),
            sessionVersion: { increment: 1 },
          },
        });
      } else {
        savedUser = await tx.user.create({
          data: {
            fullName,
            email: invite.email,
            phoneNumber,
            passwordHash,
            role: invite.role,
            organizationId: invite.organizationId || null,
            isActive: true,
            emailVerifiedAt: new Date(),
            ...(invite.role === 'ATHLETE' ? { athleteProfile: { create: { gender: 'MALE' } } } : {}),
          },
        });
      }

      await tx.staffInvite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });

      return savedUser;
    });

    await logAudit({
      actorId: acceptedUser.id,
      actorEmail: acceptedUser.email,
      action: 'STAFF_INVITE_ACCEPTED',
      entityType: 'User',
      entityId: acceptedUser.id,
      details: `${acceptedUser.email} accepted invitation and joined as ${acceptedUser.role}`,
    });

    await createSessionCookie({
      userId: acceptedUser.id,
      email: acceptedUser.email,
      fullName: acceptedUser.fullName,
      role: acceptedUser.role as UserRole,
      sessionVersion: acceptedUser.sessionVersion,
    });

    return NextResponse.json({
      ok: true,
      user: {
        id: acceptedUser.id,
        fullName: acceptedUser.fullName,
        email: acceptedUser.email,
        role: acceptedUser.role,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Could not accept invitation.' }, { status: 400 });
  }
}
