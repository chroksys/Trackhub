# TrackHub Enterprise — Uganda Athletics Event Management System

**Architecture:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · Prisma ORM · Supabase (PostgreSQL 16 + Realtime) · HMAC-SHA256 Signed QR · Offline-First Gate Scanner · Async Payment Webhooks · Recharts · PDF (`pdf-lib`) & Excel (`xlsx`)

---

## Local Quick Start (Clean Database)

```powershell
npm install
npx prisma generate
npx prisma db push
npx tsx prisma/bootstrap.ts
npm run dev
```

Open `http://localhost:3000`.

### Clean Administrator Login
- **Email:** `admin@trackhub.ug`
- **Password:** `TrackHub2026!`

All data tables start empty so you can enter your own real venues, clubs, events, races, staff, and tickets from scratch.

---

## Connecting Production Supabase (PostgreSQL 16)

1. Open your Supabase project → **SQL Editor** and run [`supabase/migrations/0001_trackhub_schema.sql`](supabase/migrations/0001_trackhub_schema.sql) (creates all 14 tables, venue capacity trigger, Payment XOR constraint, and Realtime publication on `tickets` & `race_results`).
2. Copy your Supabase PostgreSQL connection string and API keys into `.env`:
   - `DATABASE_URL` (and set `provider = "postgresql"` in `prisma/schema.prisma`)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Run `npx prisma generate && npm run build`.
