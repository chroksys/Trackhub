import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createSessionCookie, getSessionUser, hashPassword, UserRole, verifyPassword } from '@/lib/auth';

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();

    // Change Password flow (M12: revoke all other sessions and issue fresh cookie for current session)
    if (body.action === 'change_password') {
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 8) {
        return NextResponse.json({ error: 'New password must be at least 8 characters.' }, { status: 400 });
      }
      const valid = await verifyPassword(currentPassword, user.passwordHash);
      if (!valid) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
      }
      const passwordHash = await hashPassword(newPassword);
      const updatedUser = await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      });
      await createSessionCookie({
        userId: updatedUser.id,
        email: updatedUser.email,
        fullName: updatedUser.fullName,
        role: updatedUser.role as UserRole,
        sessionVersion: updatedUser.sessionVersion,
      });
      return NextResponse.json({ ok: true, message: 'Password changed and other sessions signed out.' });
    }

    // Profile Update flow
    const fullName = String(body.fullName || user.fullName).trim();
    const phoneNumber = String(body.phoneNumber || '').trim();
    if (!fullName) {
      return NextResponse.json({ error: 'Full name cannot be empty.' }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { fullName, phoneNumber },
    });

    if (user.role === 'ATHLETE') {
      await prisma.athlete.upsert({
        where: { userId: user.id },
        update: {
          gender: ['MALE', 'FEMALE', 'OTHER'].includes(body.gender) ? body.gender : 'MALE',
          clubId: body.clubId || null,
          dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
        },
        create: {
          userId: user.id,
          gender: ['MALE', 'FEMALE', 'OTHER'].includes(body.gender) ? body.gender : 'MALE',
          clubId: body.clubId || null,
          dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
        },
      });
    }

    return NextResponse.json({ ok: true, message: 'Profile updated successfully.' });
  } catch {
    return NextResponse.json({ error: 'Could not update profile.' }, { status: 400 });
  }
}
