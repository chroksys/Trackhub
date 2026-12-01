import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { getAppBaseUrl, sendStaffInviteEmail } from '@/lib/email';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_INVITE_ROLES = ['ADMIN', 'ORGANIZER', 'REFEREE', 'GATE_STAFF', 'ATHLETE', 'FAN'];

// GET /api/users/invite?token=... -> Validate an invite token for the Accept Invite page
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = (searchParams.get('token') || '').trim();
  if (!token) {
    return NextResponse.json({ valid: false, error: 'Missing invitation token.' }, { status: 400 });
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const invite = await prisma.staffInvite.findUnique({
    where: { tokenHash },
    include: { invitedBy: { select: { fullName: true } } },
  });

  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
    return NextResponse.json(
      { valid: false, error: 'This invitation link is invalid or has expired.' },
      { status: 404 }
    );
  }

  return NextResponse.json({
    valid: true,
    email: invite.email,
    fullName: invite.fullName,
    role: invite.role,
    invitedByName: invite.invitedBy.fullName,
    expiresAt: invite.expiresAt.toISOString(),
  });
}

// POST /api/users/invite -> Admin invites a colleague by real email
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.fullName || '').trim();
    const role = ALLOWED_INVITE_ROLES.includes(body.role) ? String(body.role) : 'ORGANIZER';

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid real email address.' }, { status: 400 });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours

    const invite = await prisma.staffInvite.create({
      data: {
        email,
        fullName,
        role,
        organizationId: user.organizationId || null,
        invitedById: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const inviteUrl = `${getAppBaseUrl(req)}/accept-invite?token=${encodeURIComponent(rawToken)}`;
    const emailRes = await sendStaffInviteEmail({
      to: email,
      fullName: fullName || email.split('@')[0],
      role,
      invitedByName: user.fullName,
      inviteUrl,
    });

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'STAFF_INVITED',
      entityType: 'StaffInvite',
      entityId: invite.id,
      details: `Invited ${email} as ${role} (Email sent: ${emailRes.sent ? emailRes.provider : 'link-only'})`,
    });

    return NextResponse.json(
      {
        ok: true,
        invite: { id: invite.id, email: invite.email, fullName: invite.fullName, role: invite.role, expiresAt },
        inviteUrl,
        emailSent: emailRes.sent,
        emailProvider: emailRes.provider,
        emailNote: emailRes.sent
          ? `Invitation email sent to ${email}.`
          : 'Invite link generated! Share this one-time link directly with your colleague (configure RESEND_API_KEY or SMTP_HOST to send automatically).',
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Could not create invitation.' }, { status: 400 });
  }
}
