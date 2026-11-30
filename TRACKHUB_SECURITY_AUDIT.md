# TrackHub — Full System Audit (Functionality, Security, Fix List)

**Audit date:** November 30, 2026
**Scope:** Next.js 15 app, Prisma + Supabase PostgreSQL, Vercel deployment, GitHub repo `chroksys/Trackhub`
**Method:** Code review of every API route and page, plus live checks against the Supabase project and `npm audit`.

> Items marked **[VERIFIED LIVE]** were reproduced against the running system. Items marked **[CODE REVIEW]** come from reading the code.

---

## 1. Overall Verdict

| Area | Rating | Summary |
| :--- | :--- | :--- |
| Architecture and structure | Good | Clean separation of public site, role console, and API; typed end to end. |
| Feature coverage | Good | All three pillars work end to end in sandbox mode. |
| **Security** | **Not ready for real money** | Three critical issues below must be fixed before launch. |
| Data integrity | Fair | Good constraints, but ticket overselling is possible under concurrent load. |
| Scale and performance | Fair | Fine for a pilot; several queries load whole tables into memory. |
| Test coverage | None | No automated tests exist for the Next.js version. |

**Bottom line:** The product works and looks right, but it must not take real payments or hold real athlete data until the Critical items (C1–C4) are closed. All four are small, well-understood fixes.

---

## 2. CRITICAL — Fix Before Anything Else

### C1. Database tables are publicly readable and writable through the Supabase API [VERIFIED LIVE]
Supabase exposes every table in the `public` schema through its REST API. The anon key is public by design (it ships to every browser as `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Tables created by Prisma have **Row Level Security turned off**, so anyone holding that key can call `https://<project>.supabase.co/rest/v1/User` and get data back. The test request returned HTTP 200 with a real row.

- **Impact:** Anyone can read `User.passwordHash`, phone numbers, orders, and tickets, and can insert, edit, or delete rows (for example create a paid order, mark tickets valid, or promote themselves to ADMIN).
- **Fix:** Enable RLS on all 17 tables with no policies. Prisma connects as the `postgres` role, which bypasses RLS, so the app keeps working while the public API is locked out. Also revoke `anon` and `authenticated` grants on the schema.

### C2. Anyone can mark a ticket purchase as paid [CODE REVIEW]
`/api/tickets/checkout` accepts `simulateStatus` from the request body. A caller can send `"simulateStatus": "COMPLETED"` and receive valid QR tickets without paying. The same applies to athlete race registration, which always records a completed payment.

- **Fix:** Remove `simulateStatus` from client input. Create orders as `PENDING`, call Flutterwave or Pesapal server-side, and only issue tickets when the verified webhook confirms payment. Keep the simulator behind an `if (process.env.PAYMENTS_SANDBOX === 'true')` check that is off in production.

### C3. The payment webhook can be called by anyone [CODE REVIEW]
In `/api/webhooks/payments`, the signature check only runs when a `verif-hash` header is present **and** the `x-trackhub-provider` header says FLUTTERWAVE. An attacker simply omits the header, or sets the provider to PESAPAL, and the check is skipped. They can then settle any pending payment for free. The handler also never verifies the paid amount or currency against the order, and it issues a single REGULAR ticket regardless of what was bought.

- **Fix:** Reject the request unless the signature is present and matches (constant-time compare). Do not trust the provider header. Re-verify the transaction with the provider API, check amount and currency equal the order total, and issue the exact tickets recorded on the order.

### C4. Real credentials were shared in chat, and defaults ship in code [CODE REVIEW]
- The Supabase database password appeared in this conversation. **Rotate it now** in Supabase, then update `.env` and Vercel.
- `src/lib/auth.ts` and `src/lib/qr.ts` fall back to hard-coded secrets when `JWT_SECRET` or `QR_HMAC_SECRET` are unset. If either is missing in Vercel, anyone can forge admin sessions or valid QR tickets. The example values in `.env` are also public in this repo's history.
- The seeded admin password `TrackHub2026!` is documented in the README and in this project.
- **Fix:** Throw at startup if a secret is missing instead of falling back. Generate fresh 64-character secrets for Vercel. Change the admin password on first login. Confirmed good: `.env` is **not** tracked by Git (only `.env.example` is).

---

## 3. HIGH — Fix Before Public Launch

| # | Issue | Where | Fix |
| :--- | :--- | :--- | :--- |
| H1 | **Ticket overselling under concurrent load.** Count-then-insert runs in a default-isolation transaction, so two simultaneous buyers can both pass the limit check. | `api/tickets/checkout`, `api/registrations` | Use `Serializable` isolation or lock the event row (`SELECT … FOR UPDATE`). Apply the same to race entry limits. |
| H2 | **Organizer role is not tenant-scoped.** ORGANIZER has the same global access as ADMIN, so one federation's organizer can read and edit another's events, orders, analytics, and reports. | All admin routes, `lib/analytics.ts` | Filter every query by `organizationId`; reserve global access for ADMIN. |
| H3 | **Draft and cancelled events are public.** `/events/[id]` has no status check, and public `GET /api/events` and `GET /api/races` return DRAFT events and referee names. | `events/[id]/page.tsx`, `api/events`, `api/races` | Only return PUBLISHED/COMPLETED to anonymous users; strip referee and organization fields. |
| H4 | **No rate limiting anywhere.** Login, register, forgot-password, promo validation, and gate scan can be brute-forced or spammed. | All `/api/auth/*`, `api/marketing`, `api/tickets/scan` | Add per-IP and per-account limits (Upstash Redis or Vercel WAF) and lockout after repeated failures. |
| H5 | **Password reset does not work in production.** The token is only written to server logs; no email is sent. In development the token is returned in the API response, which would be a takeover bug if `NODE_ENV` were ever not `production`. | `api/auth/forgot-password` | Send the link by email (Resend/SMTP), never log the token, never return it in the response. |
| H6 | **Vulnerable dependencies.** `npm audit` reports 8 issues (7 high): `xlsx` (prototype pollution, ReDoS, no fix available), `postcss` via Next, `zod`, `effect`. | `package.json` | Replace `xlsx` with `exceljs`; upgrade Next and zod; run `npm audit` in CI. |
| H7 | **Scanner accepts a bare token with no signature check.** Pasting `TH-XXXX` without `.SIGNATURE` skips the HMAC test, defeating its purpose. A ticket scanned at the wrong event is also accepted (no event match). | `lib/qr.ts`, `api/tickets/scan` | Require the signature on every scan; require the gate's selected event to equal the ticket's event. |

---

## 4. MEDIUM — Correctness and Business Rules

1. **Event times are shifted by 3 hours.** The date picker sends a local time with no timezone, the server parses it as UTC, and browsers display it in East Africa Time. Store timestamps with an explicit `+03:00` offset (or convert from `Africa/Kampala` on the server) and format with a fixed timezone.
2. **Registration ignores eligibility.** An athlete can enter any race regardless of gender, age, or category (a woman can enter a Men's race). Add category and age checks.
3. **Bib numbers use `Math.random()`.** Collisions are possible and there is no uniqueness constraint per race. Add `@@unique([raceId, bibNumber])` and generate sequentially.
4. **Refunds only change database status.** No call is made to Flutterwave or Pesapal, so no money actually moves back to the customer.
5. **Broadcast messages are not delivered.** The Marketing screen says "Dispatch", but it only records the announcement and counts recipients. No email or SMS is sent. Either wire a provider or relabel the button.
6. **Promo codes can be over-redeemed** under concurrent use (read-then-increment). Use an atomic conditional update.
7. **Double-click can create two orders.** The idempotency key is regenerated on every submit; generate it once when the checkout form opens.
8. **Offline scanning can double-admit.** Two gates working offline can both accept the same ticket; the conflict is only detected on sync. Surface sync rejections to staff and flag the duplicate admission.
9. **Audit log is incomplete.** Refunds, user edits, and result entry are logged. Event edits, role changes through the dropdown, user creation, user deactivation, and payment settlement are not.
10. **Admin can lock themselves out.** The role dropdown lets the last ADMIN demote themselves. Block demotion or deactivation of the final admin.
11. **Input validation is hand-rolled.** `zod` is installed but unused. Invalid numbers (`NaN`), negative prices, and unvalidated image paths reach the database or CSS `url()`. Validate every request body with zod.
12. **Sessions are not revocable.** Changing a password does not sign out other devices. Add a `sessionVersion` to the user and the JWT.
13. **Registration reveals whether an email exists** (409 response). Acceptable for UX, but pair with rate limiting.

---

## 5. Performance and Scale

- **Homepage loads every order and ticket for every published event** just to count seats left. Replace with `groupBy`/`count` queries or a cached counter.
- **Analytics** pulls all tickets and payments into memory and loops per event. Move aggregation into SQL (`groupBy`, `_sum`) and add date-range limits.
- **No pagination** on tickets (hard-capped at 30), orders, users, audit log, and events list. Add cursor pagination.
- **No database indexes** beyond uniques. Add indexes on `Ticket.orderId`, `Order.eventId`, `Payment.status`, `Registration.raceId`, `Event.status/startDateTime`.
- **Every page is `force-dynamic`**, including the public homepage. Use short ISR caching (30–60s) for public catalog pages.
- **PDF and report generation run inside request handlers.** Fine for pilot size; move to background jobs for thousands of tickets.

---

## 6. Functional Gaps (Not Bugs, Just Missing)

- Edit and archive screens for **Races, Venues, and Clubs** (Events and Users already have them).
- **Athlete withdrawal** and self-service cancellation with entry-fee rules.
- **Real email and SMS** (Resend plus Africa's Talking) for tickets, receipts, resets, and broadcasts.
- **Custom event poster upload** to Supabase Storage.
- **Live stadium scoreboard** using Supabase Realtime.
- **Outbound Flutterwave/Pesapal integration** (the inbound webhook exists).
- **Automated tests and CI** (Vitest for logic, Playwright for checkout, scan, refund flows).
- Security headers (CSP, HSTS, X-Frame-Options) and error monitoring (Sentry).
- Data retention and consent text for athlete personal data (relevant to Uganda's Data Protection and Privacy Act, 2019).

---

## 7. Strengths Worth Keeping

- Passwords hashed with bcrypt (cost 12); sessions are signed, `httpOnly`, `sameSite=lax`, and re-checked against the database on every request (deactivated users are cut off immediately).
- Login returns one generic error for wrong email or password; the reset flow also avoids confirming whether an account exists.
- Reset tokens are single-use, SHA-256 hashed, and expire in 30 minutes.
- Revenue counts only `COMPLETED` payments; failed attempts are excluded.
- Payments are tied to exactly one order or one registration; money records are never hard-deleted.
- QR tickets are HMAC-signed and check-in uses an atomic conditional update, so a ticket cannot be admitted twice online.
- Ticket PDFs are only downloadable by the owner, an admin, or the holder of the secret QR token.
- `.env` is excluded from Git; role checks are enforced on the server in every API route, not just hidden in the UI.

---

## 8. Recommended Fix Order

1. **Today:** Rotate the Supabase DB password; enable RLS on all tables (C1, C4); set fresh secrets in Vercel and fail fast when missing.
2. **This week:** Remove `simulateStatus`, harden the webhook, add payment verification (C2, C3); add status checks to public endpoints (H3); add event locking for overselling (H1).
3. **Before launch:** Rate limiting (H4), email delivery for resets and tickets (H5), replace `xlsx` and upgrade dependencies (H6), scanner event matching and signature enforcement (H7), tenant scoping (H2), timezone fix (M1).
4. **After launch:** Pagination and query optimization, tests and CI, Realtime scoreboard, poster uploads, eligibility rules, remaining audit coverage.
