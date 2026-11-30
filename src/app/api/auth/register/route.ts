import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createSessionCookie, hashPassword, UserRole } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phoneNumber = String(body.phoneNumber || '').trim();
    const password = String(body.password || '');
    const role: UserRole = body.role === 'ATHLETE' ? 'ATHLETE' : 'FAN';

    if (!fullName || !email || password.length < 8) {
      return NextResponse.json(
        { error: 'Full name, valid email, and a password of at least 8 characters are required.' },
        { status: 400 }
      );
    }

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        phoneNumber,
        passwordHash,
        role,
        ...(role === 'ATHLETE' ? { athleteProfile: { create: { gender: 'MALE' } } } : {}),
      },
    });

    await createSessionCookie({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role,
    });

    return NextResponse.json({ user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Registration failed.' }, { status: 500 });
  }
}
