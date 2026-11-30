import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { prisma } from './prisma';

const COOKIE_NAME = 'trackhub_session';
const DEV_FALLBACK_SECRET = 'trackhub-dev-only-jwt-secret-not-for-production-2026';

function getJwtSecretKey(): Uint8Array {
  const configured = process.env.JWT_SECRET?.trim();
  const isWeakOrDefault =
    !configured ||
    configured.length < 24 ||
    configured.includes('change-in-production') ||
    configured.includes('change-this');

  if (process.env.NODE_ENV === 'production' && isWeakOrDefault) {
    throw new Error('FATAL: JWT_SECRET must be set to a strong (>=24 char) secret in production.');
  }

  return new TextEncoder().encode(configured || DEV_FALLBACK_SECRET);
}

export type UserRole = 'ADMIN' | 'ORGANIZER' | 'ATHLETE' | 'FAN' | 'REFEREE' | 'GATE_STAFF';

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  sessionVersion: number;
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function createSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecretKey());

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    const userId = payload.userId as string | undefined;
    const tokenSessionVersion = payload.sessionVersion as number | undefined;
    if (!userId || typeof tokenSessionVersion !== 'number') return null;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { organization: true, athleteProfile: { include: { club: true } } },
    });
    if (!user || !user.isActive) return null;
    if (user.sessionVersion !== tokenSessionVersion) return null;
    return user;
  } catch {
    return null;
  }
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return fullName.slice(0, 2).toUpperCase() || 'TH';
}
