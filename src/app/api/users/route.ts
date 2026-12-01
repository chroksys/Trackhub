import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser, hashPassword } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const VALID_ROLES = ['ADMIN', 'ORGANIZER', 'ATHLETE', 'FAN', 'REFEREE', 'GATE_STAFF'];

async function isLastActiveAdmin(targetId: string): Promise<boolean> {
  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { role: true, isActive: true } });
  if (!target || target.role !== 'ADMIN' || !target.isActive) return false;
  const activeAdmins = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
  return activeAdmins <= 1;
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const action = String(body.action || 'create_user');

    if (action === 'create_user') {
      const fullName = String(body.fullName || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phoneNumber = String(body.phoneNumber || '').trim();
      const role = VALID_ROLES.includes(body.role) ? body.role : 'FAN';
      const password = String(body.password || '');

      if (!fullName || !email || password.length < 8) {
        return NextResponse.json({ error: 'Full name, valid email, and password (8+ chars) are required.' }, { status: 400 });
      }
      const passwordHash = await hashPassword(password);
      const created = await prisma.user.create({
        data: {
          fullName,
          email,
          phoneNumber,
          role,
          passwordHash,
          emailVerifiedAt: new Date(),
          organizationId: user.organizationId || undefined,
          ...(role === 'ATHLETE' ? { athleteProfile: { create: { gender: 'MALE' } } } : {}),
        },
      });
      await logAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'USER_CREATED',
        entityType: 'User',
        entityId: created.id,
        details: `Created user ${created.email} with role ${created.role}`,
      });
      return NextResponse.json({ user: { id: created.id, fullName: created.fullName, email: created.email, role: created.role } }, { status: 201 });
    }

    if (action === 'edit_user') {
      const targetId = String(body.userId || '').trim();
      const fullName = String(body.fullName || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phoneNumber = String(body.phoneNumber || '').trim();
      const role = VALID_ROLES.includes(body.role) ? body.role : undefined;
      const newPassword = String(body.password || '');

      if (!targetId || !fullName || !email) {
        return NextResponse.json({ error: 'Full name and email are required.' }, { status: 400 });
      }
      if (newPassword && newPassword.length < 8) {
        return NextResponse.json({ error: 'New password must be at least 8 characters.' }, { status: 400 });
      }

      // M10: Prevent demoting the last active Admin
      if (role && role !== 'ADMIN' && (await isLastActiveAdmin(targetId))) {
        return NextResponse.json({ error: 'Cannot demote the last active Administrator.' }, { status: 400 });
      }

      const data: Record<string, unknown> = { fullName, email, phoneNumber };
      if (role) data.role = role;
      if (newPassword) {
        data.passwordHash = await hashPassword(newPassword);
        data.sessionVersion = { increment: 1 };
      }

      const updated = await prisma.user.update({ where: { id: targetId }, data });
      if (role === 'ATHLETE') {
        await prisma.athlete.upsert({ where: { userId: targetId }, update: {}, create: { userId: targetId, gender: 'MALE' } });
      }
      await logAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'USER_EDITED',
        entityType: 'User',
        entityId: targetId,
        details: `Updated ${updated.email} (Role: ${updated.role}${newPassword ? ', Password reset & sessions revoked' : ''})`,
      });
      return NextResponse.json({ user: { id: updated.id, fullName: updated.fullName, email: updated.email, role: updated.role } });
    }

    if (action === 'update_role') {
      const targetId = String(body.userId || '').trim();
      const role = VALID_ROLES.includes(body.role) ? body.role : 'FAN';

      // M10: Prevent demoting the last active Admin
      if (role !== 'ADMIN' && (await isLastActiveAdmin(targetId))) {
        return NextResponse.json({ error: 'Cannot demote the last active Administrator.' }, { status: 400 });
      }

      const updated = await prisma.user.update({
        where: { id: targetId },
        data: { role, sessionVersion: { increment: 1 } },
      });
      if (role === 'ATHLETE') {
        await prisma.athlete.upsert({ where: { userId: targetId }, update: {}, create: { userId: targetId, gender: 'MALE' } });
      }
      await logAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'USER_ROLE_CHANGED',
        entityType: 'User',
        entityId: targetId,
        details: `Changed ${updated.email} role to ${updated.role}`,
      });
      return NextResponse.json({ user: { id: updated.id, fullName: updated.fullName, email: updated.email, role: updated.role } });
    }

    if (action === 'toggle_active') {
      const targetId = String(body.userId || '').trim();
      if (targetId === user.id) return NextResponse.json({ error: 'Cannot deactivate your own account.' }, { status: 400 });
      const target = await prisma.user.findUnique({ where: { id: targetId } });
      if (!target) return NextResponse.json({ error: 'User not found.' }, { status: 404 });

      // M10: Prevent deactivating the last active Admin
      if (target.isActive && (await isLastActiveAdmin(targetId))) {
        return NextResponse.json({ error: 'Cannot deactivate the last active Administrator.' }, { status: 400 });
      }

      const updated = await prisma.user.update({
        where: { id: targetId },
        data: { isActive: !target.isActive, sessionVersion: { increment: 1 } },
      });
      await logAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'USER_STATUS_TOGGLED',
        entityType: 'User',
        entityId: targetId,
        details: `${updated.email} is now ${updated.isActive ? 'ACTIVE' : 'DEACTIVATED'}`,
      });
      return NextResponse.json({ user: { id: updated.id, email: updated.email, isActive: updated.isActive } });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'User operation failed.' }, { status: 400 });
  }
}
