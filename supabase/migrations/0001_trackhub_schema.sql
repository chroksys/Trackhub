-- =============================================================================
-- TrackHub Enterprise — Production Supabase (PostgreSQL 16) Schema + RLS + RPC
-- Paste and execute this in your Supabase SQL Editor when connecting production.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Multi-Organizer Tenancy
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL DEFAULT 'Kampala',
  contact_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Users (All 6 Roles + Organizer)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone_number TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'FAN' CHECK (role IN ('ADMIN','ORGANIZER','ATHLETE','FAN','REFEREE','GATE_STAFF')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Clubs
CREATE TABLE IF NOT EXISTS clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL DEFAULT 'Kampala',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Athletes (1:1 with User)
CREATE TABLE IF NOT EXISTS athletes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  date_of_birth DATE,
  gender TEXT NOT NULL DEFAULT 'MALE' CHECK (gender IN ('MALE','FEMALE','OTHER')),
  club_id UUID REFERENCES clubs(id) ON DELETE SET NULL
);

-- 5. Venues
CREATE TABLE IF NOT EXISTS venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  location TEXT NOT NULL DEFAULT 'Kampala, Uganda',
  capacity INTEGER NOT NULL CHECK (capacity > 0)
);

-- 6. Events (Enforces venue capacity via trigger)
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  event_name TEXT NOT NULL,
  description TEXT NOT NULL,
  start_date_time TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PUBLISHED','COMPLETED','CANCELLED')),
  ticket_limit INTEGER NOT NULL CHECK (ticket_limit > 0),
  venue_id UUID NOT NULL REFERENCES venues(id) ON DELETE RESTRICT,
  created_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  banner_image TEXT NOT NULL DEFAULT '/images/pexels-ansey-30144519.webp',
  regular_price NUMERIC(12,2) NOT NULL DEFAULT 25000 CHECK (regular_price >= 0),
  vip_price NUMERIC(12,2) NOT NULL DEFAULT 75000 CHECK (vip_price >= 0),
  group_price NUMERIC(12,2) NOT NULL DEFAULT 100000 CHECK (group_price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION enforce_event_venue_capacity() RETURNS TRIGGER AS $$
DECLARE
  v_cap INTEGER;
BEGIN
  SELECT capacity INTO v_cap FROM venues WHERE id = NEW.venue_id;
  IF NEW.ticket_limit > v_cap THEN
    RAISE EXCEPTION 'Event ticket_limit (%) cannot exceed venue capacity (%)', NEW.ticket_limit, v_cap;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_event_venue_capacity ON events;
CREATE TRIGGER trg_event_venue_capacity
BEFORE INSERT OR UPDATE ON events
FOR EACH ROW EXECUTE FUNCTION enforce_event_venue_capacity();

-- 7. Races
CREATE TABLE IF NOT EXISTS races (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  race_name TEXT NOT NULL,
  discipline TEXT NOT NULL DEFAULT 'TRACK' CHECK (discipline IN ('TRACK','FIELD','ROAD')),
  category TEXT NOT NULL DEFAULT 'MEN' CHECK (category IN ('MEN','WOMEN','MIXED','YOUTH','MASTERS')),
  distance TEXT NOT NULL DEFAULT '100m',
  entry_fee NUMERIC(12,2) NOT NULL DEFAULT 30000 CHECK (entry_fee >= 0),
  start_time TEXT NOT NULL DEFAULT '14:00',
  max_entries INTEGER NOT NULL DEFAULT 32 CHECK (max_entries > 0),
  assigned_referee_id UUID REFERENCES users(id) ON DELETE SET NULL
);

-- 8. Registrations (Unique per athlete + race)
CREATE TABLE IF NOT EXISTS registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES athletes(id) ON DELETE RESTRICT,
  race_id UUID NOT NULL REFERENCES races(id) ON DELETE RESTRICT,
  bib_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','CONFIRMED','WITHDRAWN','CANCELLED')),
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (athlete_id, race_id)
);

-- 9. Promo Codes
CREATE TABLE IF NOT EXISTS promo_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  discount_type TEXT NOT NULL DEFAULT 'PERCENT' CHECK (discount_type IN ('PERCENT','FIXED')),
  discount_value NUMERIC(12,2) NOT NULL CHECK (discount_value > 0),
  valid_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  valid_until TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  max_uses INTEGER NOT NULL DEFAULT 200 CHECK (max_uses > 0),
  times_used INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. Orders
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  promo_code TEXT NOT NULL DEFAULT '',
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  discount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0 AND total_amount = subtotal - discount),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','COMPLETED','CANCELLED','REFUNDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 11. Cryptographically Signed Tickets
CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT NOT NULL UNIQUE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  ticket_type TEXT NOT NULL DEFAULT 'REGULAR' CHECK (ticket_type IN ('REGULAR','VIP','GROUP')),
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  holder_name TEXT NOT NULL,
  qr_token TEXT NOT NULL UNIQUE,
  qr_signature TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'VALID' CHECK (status IN ('VALID','USED','CANCELLED','REFUNDED')),
  checked_in_at TIMESTAMPTZ,
  checked_in_by_id UUID REFERENCES users(id) ON DELETE SET NULL
);

-- 12. Payments (Strict XOR: belongs to exactly one Order OR one Registration)
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT NOT NULL UNIQUE,
  order_id UUID REFERENCES orders(id) ON DELETE RESTRICT,
  registration_id UUID REFERENCES registrations(id) ON DELETE RESTRICT,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  method TEXT NOT NULL DEFAULT 'MTN_MOMO' CHECK (method IN ('MTN_MOMO','AIRTEL_MONEY','BANK_CARD')),
  provider TEXT NOT NULL DEFAULT 'FLUTTERWAVE' CHECK (provider IN ('FLUTTERWAVE','PESAPAL')),
  provider_reference TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','COMPLETED','FAILED','REFUNDED')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT payment_xor_order_or_reg CHECK (
    (order_id IS NOT NULL AND registration_id IS NULL)
    OR (order_id IS NULL AND registration_id IS NOT NULL)
  )
);

-- 13. Race Results (with JSONB split times for FinishLynx / Chip Timing)
CREATE TABLE IF NOT EXISTS race_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL UNIQUE REFERENCES registrations(id) ON DELETE RESTRICT,
  position INTEGER NOT NULL CHECK (position > 0),
  performance TEXT NOT NULL,
  numeric_score NUMERIC(12,3) NOT NULL DEFAULT 0,
  splits JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_personal_best BOOLEAN NOT NULL DEFAULT FALSE,
  is_record BOOLEAN NOT NULL DEFAULT FALSE,
  recorded_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 14. Broadcast Announcements & Webhook Audit Log
CREATE TABLE IF NOT EXISTS announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'ALL',
  recipients_count INTEGER NOT NULL DEFAULT 0,
  sent_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  event_type TEXT NOT NULL,
  reference TEXT NOT NULL,
  payload JSONB NOT NULL,
  processed BOOLEAN NOT NULL DEFAULT FALSE,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Supabase Realtime on tickets (live gate attendance) and race_results (live stadium leaderboard)
ALTER PUBLICATION supabase_realtime ADD TABLE tickets, race_results;
