import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const [venues, clubs, organizations] = await Promise.all([
    prisma.venue.findMany({ include: { _count: { select: { events: true } } }, orderBy: { name: 'asc' } }),
    prisma.club.findMany({ include: { _count: { select: { athletes: true } } }, orderBy: { name: 'asc' } }),
    prisma.organization.findMany({ include: { _count: { select: { events: true, users: true } } }, orderBy: { name: 'asc' } }),
  ]);
  return NextResponse.json({ venues, clubs, organizations });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const entity = body.entity || 'venue';

    if (entity === 'club') {
      const club = await prisma.club.create({
        data: { name: String(body.name || '').trim(), city: String(body.city || 'Kampala').trim() },
      });
      return NextResponse.json({ club }, { status: 201 });
    }

    if (entity === 'organization') {
      const name = String(body.name || '').trim();
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const organization = await prisma.organization.create({
        data: { name, slug, city: String(body.city || 'Kampala'), contactEmail: String(body.contactEmail || '') },
      });
      return NextResponse.json({ organization }, { status: 201 });
    }

    const capacity = Number(body.capacity);
    if (!Number.isFinite(capacity) || capacity <= 0) {
      return NextResponse.json({ error: 'Venue capacity must be a positive number.' }, { status: 400 });
    }
    const venue = await prisma.venue.create({
      data: {
        name: String(body.name || '').trim(),
        location: String(body.location || 'Kampala, Uganda').trim(),
        capacity,
      },
    });
    return NextResponse.json({ venue }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Record already exists or fields are invalid.' }, { status: 400 });
  }
}
