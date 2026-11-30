import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { parseKampalaDateTime } from '@/lib/validation';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body.action || '');

    // Public promo code validation for checkout (rate-limited to prevent brute-force guessing)
    if (action === 'validate_promo') {
      const ip = getClientIp(req);
      const rl = checkRateLimit(`promo:${ip}`, 30, 60_000);
      if (!rl.allowed) {
        return NextResponse.json(
          { valid: false, message: `Too many promo attempts. Try again in ${rl.retryAfterSec}s.` },
          { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
        );
      }

      const code = String(body.code || '').trim().toUpperCase();
      const subtotal = Number(body.subtotal || 0);
      if (!code) return NextResponse.json({ valid: false, message: 'Enter a promotional code.' }, { status: 400 });

      const promo = await prisma.promoCode.findUnique({ where: { code } });
      const now = new Date();
      if (!promo || !promo.isActive || now < promo.validFrom || now > promo.validUntil || promo.timesUsed >= promo.maxUses) {
        return NextResponse.json({ valid: false, message: 'Promotional code is invalid, inactive, or expired.' }, { status: 400 });
      }
      const discount =
        promo.discountType === 'PERCENT'
          ? Math.round((subtotal * promo.discountValue) / 100)
          : Math.min(subtotal, promo.discountValue);
      return NextResponse.json({
        valid: true,
        code: promo.code,
        discount,
        total: Math.max(0, subtotal - discount),
        message: `Code ${promo.code} applied — UGX ${discount.toLocaleString('en-UG')} off.`,
      });
    }

    const user = await getSessionUser();
    if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    if (action === 'create_promo') {
      const promo = await prisma.promoCode.create({
        data: {
          code: String(body.code || '').trim().toUpperCase(),
          description: String(body.description || '').trim(),
          discountType: body.discountType === 'FIXED' ? 'FIXED' : 'PERCENT',
          discountValue: Math.max(1, Number(body.discountValue || 10)),
          validFrom: parseKampalaDateTime(String(body.validFrom || '')),
          validUntil: parseKampalaDateTime(String(body.validUntil || '')),
          maxUses: Math.max(1, Math.floor(Number(body.maxUses || 200))),
          isActive: body.isActive !== false,
        },
      });
      return NextResponse.json({ promo }, { status: 201 });
    }

    if (action === 'toggle_promo') {
      const existing = await prisma.promoCode.findUnique({ where: { id: String(body.promoId || '') } });
      if (!existing) return NextResponse.json({ error: 'Promo not found.' }, { status: 404 });
      const promo = await prisma.promoCode.update({
        where: { id: existing.id },
        data: { isActive: !existing.isActive },
      });
      return NextResponse.json({ promo });
    }

    if (action === 'broadcast') {
      const title = String(body.title || '').trim();
      const message = String(body.message || '').trim();
      const audience = String(body.audience || 'ALL');
      const eventId = body.eventId ? String(body.eventId) : null;

      let recipientsCount = 0;
      if (audience === 'ATHLETES') {
        recipientsCount = await prisma.user.count({ where: { role: 'ATHLETE', isActive: true } });
      } else if (audience === 'TICKET_HOLDERS') {
        recipientsCount = await prisma.order.count({ where: { status: 'COMPLETED', ...(eventId ? { eventId } : {}) } });
      } else if (audience === 'OFFICIALS') {
        recipientsCount = await prisma.user.count({ where: { role: { in: ['REFEREE', 'GATE_STAFF', 'ADMIN', 'ORGANIZER'] }, isActive: true } });
      } else {
        recipientsCount = await prisma.user.count({ where: { isActive: true } });
      }

      const announcement = await prisma.announcement.create({
        data: { title, message, audience, eventId, recipientsCount, sentById: user.id },
      });
      return NextResponse.json({ announcement }, { status: 201 });
    }

    return NextResponse.json({ error: 'Unknown marketing action.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Marketing action failed.' }, { status: 400 });
  }
}
