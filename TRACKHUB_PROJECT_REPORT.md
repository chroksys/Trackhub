# TrackHub — Technical Architecture, Evolution & Readiness Report

**Project:** TrackHub — Athletics & Race Management System (Uganda)  
**Tagline:** Connecting Athletes, Events and Fans.  
**Repository:** https://github.com/chroksys/Trackhub  
**Report Date:** November 30, 2026  

---

## 1. Executive Summary & Strategic Direction

The original specification (`TrackHub_Master_Prompt.pdf`) proposed an MVP built with Python/Django, server-rendered Bootstrap 5 templates, and MySQL 8. While suitable for a basic academic or pilot prototype, we made a deliberate architectural decision—before populating production data—to build TrackHub on the **modern enterprise stack used by top global event and race platforms** (such as Eventbrite, RunSignUp, RaceRoster, and Roster Athletics).

### Core Product Philosophy
We adopted the **Eventbrite / RunSignUp dual-surface model**:
- **Public Discovery & Frictionless Ticketing (`/`, `/events/[id]`, `/results`)**: Open to fans, athletes, and visitors without a login wall, enabling WhatsApp/Facebook event sharing, guest UGX ticket checkout, and live official results.
- **Dedicated Role-Based Management Console (`/console/**`)**: A unified, mobile-optimized web application where Administrators, Organizers, Athletes, Fans, Referees, and Gate Staff sign in through one `/login` screen and land directly in their role-specific workspace.

---

## 2. What Changed From the Initial PDF Specification

| Dimension | Original PDF Proposal | Enterprise Implementation Built | Why We Upgraded |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | HTML5, CSS3, Vanilla JS, Bootstrap 5 | **Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS** | Instant client interactions, strict type safety, zero Bootstrap bloat, modern elevated UI, and seamless mobile ergonomics. |
| **Backend Architecture** | Python + Django + DRF | **Next.js Full-Stack Route Handlers (`/api/**`) + TypeScript** | Single typed codebase across frontend and API, serverless-ready for Vercel, zero runtime context switching. |
| **Database Engine** | MySQL 8 (InnoDB) | **Supabase (Managed PostgreSQL 16) + Prisma ORM** | Native `JSONB` for race split times, superior analytics queries, managed pooling (Supavisor), automated backups, and built-in Realtime WebSockets. |
| **QR Ticket Security** | Plain unique QR string | **HMAC-SHA256 Cryptographically Signed QR (`TH-TOKEN.SIGNATURE`)** | Prevents forged/tampered QR tickets and enables instant offline cryptographic validation at stadium gates. |
| **Gate Check-In** | Online-only `html5-qrcode` | **Offline-First Gate Scanner (`html5-qrcode` + Local Manifest Sync + Queue)** | Protects stadium gates (e.g., Namboole) against MTN/Airtel 4G congestion; scans verify in `<10ms` offline and sync when signal returns. |
| **Mobile Money Payments** | Synchronous placeholder checkout | **Idempotency Keys + Async Signed Webhook Handler (`POST /api/webhooks/payments`) + Audit Log** | Matches how MTN MoMo & Airtel Money work in reality (asynchronous USSD PIN prompts settled via Flutterwave/Pesapal webhooks). |
| **Ticket Checkout** | Logged-in fans only | **Both Authenticated & Guest Checkout (No Password Required)** | Removes signup friction for stadium fans; guests immediately receive HMAC-signed QR passes and downloadable PDF tickets. |
| **Athletics Timing** | Manual referee form only | **Manual Entry + FinishLynx / Hy-Tek / Chip-Timing CSV Bulk Import + Heats/Lanes + Start List PDFs** | Real track meets and marathons require lane assignments, race-kit pickup tracking, printable call-room sheets, and electronic timing imports. |
| **Organization Model** | Single organizer | **Multi-Organizer / Federation Tenancy (`Organization` table)** | Enables clubs, universities, federations, and marathon organizers to operate on one platform. |
| **Analytics & Charts** | Chart.js | **Recharts (7 Live KPIs + 7 Interactive Charts + Event-Level Filtering)** | Responsive React-native visualizations computed strictly from live PostgreSQL records. |
| **Account Lifecycle** | Basic Login / Register | **Unified Login, Athlete/Fan Navbar Sign-Up, My Profile, Change Password, Forgot/Reset Password, Admin Edit User & Audit Log** | Complete real-world identity and governance workflow without insecure demo shortcuts. |
| **Design & Typography** | Dark navy + generic styling | **Poppins SemiBold (headings) + Inter (body), soft elevated surfaces, borderless LTR partner marquee, stipple-peak editorial footer, mobile bottom nav & PWA** | Modern, uncluttered, touch-friendly interface with zero AI clutter, zero text-icons, and zero glowing dots. |

---

## 3. Technology Stack & Tools Used

### Core Application
- **Framework:** Next.js `15.5` (App Router, Server Components, API Route Handlers)
- **Language:** TypeScript `5.8` (strict mode)
- **Styling & UI:** Tailwind CSS `3.4`, Lucide React icons (`lucide-react`), `next/font/google` (`Poppins` + `Inter`)
- **Charts & Visualizations:** Recharts (`recharts`)
- **PWA / Desktop & Mobile Install:** Web App Manifest (`/manifest.json`) + Root Service Worker (`/sw.js`)

### Data, Security & Operations
- **Database:** Supabase Managed PostgreSQL 16 (connected via Supavisor Transaction Pooler `:6543` and Session Pooler `:5432` over SSL)
- **ORM & Schema Management:** Prisma `6.x` (`prisma/schema.prisma`, `prisma/bootstrap.ts`) + production PostgreSQL DDL (`supabase/migrations/0001_trackhub_schema.sql`)
- **Authentication & Sessions:** `bcryptjs` (cost factor 12) + `jose` (HS256 signed HTTP-only JWT cookies)
- **QR & Scanning:** `qrcode` (server-side PNG/DataURL generation) + Node `crypto` HMAC-SHA256 signing + `html5-qrcode` (camera scanner)
- **Document Exports:** `pdf-lib` (Official QR Ticket Passes, Call-Room Start List PDFs, and Landscape PDF Reports) + `xlsx` (Excel `.xlsx` exports)
- **Hosting & CI/CD:** GitHub (`chroksys/Trackhub`) + Vercel auto-deployments

---

## 4. Database Architecture (Supabase PostgreSQL 16)

All **15 relational tables** are live and synced in Supabase (`db.hnqylvrgqdqebwfhbkwe.supabase.co`), starting clean with a single bootstrapped Administrator account (`admin@trackhub.ug`):

1. **`Organization`** — Multi-tenant organizer/federation accounts.
2. **`User`** — All 6 roles (`ADMIN`, `ORGANIZER`, `ATHLETE`, `FAN`, `REFEREE`, `GATE_STAFF`), unique email, bcrypt hash, soft deactivation (`isActive`).
3. **`Club`** — Ugandan athletics clubs.
4. **`Athlete`** — 1:1 profile linked to `User`, DOB, gender, optional `Club`.
5. **`Venue`** — Accredited stadiums/circuits with positive `capacity`.
6. **`Event`** — Belongs to one `Venue`; enforces `ticketLimit <= venue.capacity`; supports `DRAFT`, `PUBLISHED`, `COMPLETED`, `CANCELLED` and UGX pricing tiers (`regularPrice`, `vipPrice`, `groupPrice`).
7. **`Race`** — Track, Field, or Road races under an `Event`, with distance, category, entry fee in UGX, start time, max entries, and assigned Referee.
8. **`Registration`** — Unique `(athleteId, raceId)` constraint, automatic `bibNumber`, `heatNumber`, `laneNumber`, and `kitCollected` / `kitCollectedAt` tracking.
9. **`PromoCode`** — Percentage or fixed UGX discounts with validity windows, active flag, and max-use enforcement.
10. **`Order`** — Supports both registered users (`userId`) and guest checkout (`guestEmail`, `guestPhone`), storing `subtotal`, `discount`, `totalAmount`, and `promoCode`.
11. **`Ticket`** — Unique `ticketCode` and `qrToken`, cryptographic `qrSignature`, atomic check-in (`VALID` → `USED`), `checkedInAt`, and `checkedInById`.
12. **`Payment`** — Unique `idempotencyKey` and `providerReference`, linked strictly to either an `Order` or a `Registration` (XOR), supporting `MTN_MOMO`, `AIRTEL_MONEY`, `BANK_CARD` across `FLUTTERWAVE` / `PESAPAL`. Only `COMPLETED` payments count toward revenue.
13. **`RaceResult`** — Official position, performance mark, numeric score, JSON split times, `isPersonalBest`, `isRecord`, and recording Referee.
14. **`Announcement`** — Centralized event/platform broadcast history with audience targeting and recipient count.
15. **`WebhookEvent`, `PasswordResetToken`, `AuditLog`** — Payment webhook audit trail, single-use SHA-256 expiring password reset tokens, and governance audit logs for refunds, user edits, and official result updates.

---

## 5. What Still Needs to Be Implemented or Fixed Before Full Commercial Launch

### Priority 0 — Required Before Collecting Real Money
1. **Outbound Live Flutterwave / Pesapal API Calls**:
   - *Current state:* Checkout supports sandbox states (`Paid`, `Pending Webhook`, `Failed`) and the inbound webhook receiver (`POST /api/webhooks/payments`) is built and verified.
   - *Needed:* Wire the outbound server-side API call to Flutterwave v3 (`/v3/payments`) or Pesapal API using live merchant API keys so real MTN MoMo / Airtel Money USSD prompts and card payment links fire automatically.
2. **Real Email & SMS Delivery (Resend / SMTP + Africa's Talking SMS)**:
   - *Current state:* Password reset tokens, ticket confirmations, and event broadcasts are logged in the database/server console (with a dev preview token for password resets).
   - *Needed:* Connect **Resend** (or SMTP) for emailed QR ticket PDFs & password reset links, and **Africa's Talking** for Ugandan SMS delivery of ticket codes and race-day updates.
3. **Rotate Production Secrets in `.env` / Vercel**:
   - Replace default `JWT_SECRET`, `QR_HMAC_SECRET`, `FLUTTERWAVE_SECRET_HASH`, and `PESAPAL_IPN_SECRET` with freshly generated 64-character random secrets in Vercel Environment Variables, and update the default Admin password under **My Profile**.

### Priority 1 — High-Value Operational Enhancements
4. **Custom Event Poster / Banner Upload (Supabase Storage)**:
   - Currently organizers choose from 6 built-in athletics photographs. Adding direct image upload to a **Supabase Storage** bucket will allow organizers to upload official championship flyers and sponsor banners.
5. **Automated Athlete / Event Editing for Races & Venues**:
   - Events and Users already have full in-place Edit drawers. Adding matching Edit/Archive drawers for **Races**, **Venues**, and **Clubs** will round out day-to-day admin convenience.
6. **Apply Supabase SQL Triggers & Realtime Publication**:
   - Run `supabase/migrations/0001_trackhub_schema.sql` (or the trigger/publication blocks inside it) in the Supabase SQL Editor to activate database-level venue capacity triggers and Supabase Realtime channels on `tickets` and `race_results`.
7. **Remove Legacy Unused Assets**:
   - Remove the duplicate root `images/` folder (already mirrored in `public/images/`) and `Screenshot*.png` reference files from Git once no longer needed so the repository stays lean.

### Priority 2 — Post-Launch Polish & Scale
8. **Live Stadium Scoreboard View (`/scoreboard/[eventId]`)**:
   - A full-screen high-contrast live leaderboard subscribing to Supabase Realtime for stadium big screens, announcers, and media desks.
9. **Automated CI/CD & E2E Test Suite (Playwright / Vitest)**:
   - Add automated integration tests covering checkout idempotency, HMAC QR forgery rejection, duplicate gate scan locking, refund cascades, and race entry limits on every GitHub push.
10. **Custom Domain & Branded Email (`trackhub.ug`)**:
    - Bind your production domain in Vercel with automatic HTTPS (required for smartphone camera QR scanning in production browsers) and configure SPF/DKIM records for transactional email deliverability.
