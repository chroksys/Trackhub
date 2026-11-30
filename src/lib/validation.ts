import { z } from 'zod';

export const ALLOWED_BANNER_IMAGES = [
  '/images/hero-track.jpg',
  '/images/kampala-night-run.jpg',
  '/images/marathon-uganda.jpg',
  '/images/stadium-crowd.jpg',
  '/images/field-javelin.jpg',
] as const;

const SAFE_IMAGE_PATH_RE = /^\/images\/[a-zA-Z0-9._-]+\.(?:jpg|jpeg|png|webp)$/;

export function sanitizeBannerImage(input?: string | null): string {
  if (!input) return '/images/pexels-ansey-30144519.webp';
  const trimmed = input.trim();
  if (SAFE_IMAGE_PATH_RE.test(trimmed) && !trimmed.includes('..')) {
    return trimmed;
  }
  return '/images/pexels-ansey-30144519.webp';
}

/**
 * Parse a date/time string assuming Africa/Kampala (+03:00) when no timezone offset is supplied.
 */
export function parseKampalaDateTime(input: string): Date {
  const trimmed = (input || '').trim();
  if (!trimmed) {
    throw new Error('Date and time is required.');
  }
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const normalized = hasZone ? trimmed : `${trimmed}+03:00`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid date/time format.');
  }
  return parsed;
}

export const createEventSchema = z.object({
  eventName: z.string().trim().min(3, 'Event name must be at least 3 characters.').max(140),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(2000),
  venueId: z.string().trim().min(1, 'Venue is required.'),
  startDateTime: z.string().trim().min(1, 'Start date/time is required.'),
  endDateTime: z.string().trim().optional().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED']).optional(),
  regularPrice: z.coerce.number().min(0).max(50_000_000).default(20000),
  vipPrice: z.coerce.number().min(0).max(50_000_000).default(75000),
  groupPrice: z.coerce.number().min(0).max(50_000_000).default(150000),
  ticketQuota: z.coerce.number().int().min(1).max(250_000).default(500),
  bannerImage: z.string().trim().optional().nullable(),
});

export const updateEventSchema = z.object({
  id: z.string().trim().min(1),
  eventName: z.string().trim().min(3).max(140).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  venueId: z.string().trim().min(1).optional(),
  startDateTime: z.string().trim().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED']).optional(),
  regularPrice: z.coerce.number().min(0).max(50_000_000).optional(),
  vipPrice: z.coerce.number().min(0).max(50_000_000).optional(),
  groupPrice: z.coerce.number().min(0).max(50_000_000).optional(),
  ticketQuota: z.coerce.number().int().min(1).max(250_000).optional(),
  bannerImage: z.string().trim().optional().nullable(),
  assignedRefereeId: z.string().trim().optional().nullable(),
});

export const createRaceSchema = z.object({
  eventId: z.string().trim().min(1),
  raceName: z.string().trim().min(2).max(120),
  discipline: z.enum(['TRACK', 'FIELD', 'ROAD']).default('TRACK'),
  category: z.enum(['MEN', 'WOMEN', 'OPEN', 'YOUTH', 'MASTERS']).default('OPEN'),
  distanceMeters: z.coerce.number().int().min(0).max(200_000).default(0),
  entryFee: z.coerce.number().min(0).max(10_000_000).default(25000),
  maxAthletes: z.coerce.number().int().min(1).max(50_000).default(16),
});

export const checkoutSchema = z.object({
  eventId: z.string().trim().min(1, 'Event ID is required.'),
  ticketType: z.enum(['REGULAR', 'VIP', 'GROUP']).default('REGULAR'),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
  method: z.enum(['MTN_MOMO', 'AIRTEL_MONEY', 'BANK_CARD']).default('MTN_MOMO'),
  holderName: z.string().trim().min(2).max(120).optional(),
  promoCode: z.string().trim().max(40).optional().nullable(),
  idempotencyKey: z.string().trim().max(120).optional().nullable(),
  simulateStatus: z.enum(['COMPLETED', 'PENDING', 'FAILED']).optional(),
});

export const createVenueSchema = z.object({
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().min(2).max(160),
  capacity: z.coerce.number().int().min(10).max(250_000).default(5000),
  facilities: z.string().trim().max(500).optional().nullable(),
});
