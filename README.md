# Ignite @ wavefront website

Public site, parent member area (packs, booking calendar, refunds and credit), payments, and staff views for front desk, instructors and Heads. Built from the club flowchart and the clickable prototype.

## Stack
- Next.js (App Router, TypeScript), plain CSS in `src/app/globals.css`
- Supabase: Postgres, Auth and row level security (`supabase/migrations`)
- Hosting: Vercel (planned). Payments: Malaysian gateway for FPX / DuitNow QR / card / e-wallet (to choose)

## Brand
Palette `#2b6777` deep teal, `#c8d8e4` grey-blue, `#ffffff`, `#f2f2f2`, `#52ab98` sea green.
White text only on `#2b6777`; teal text only on white or `#f2f2f2`. Sea green and grey-blue are for accents and borders.

## Run locally
```bash
npm install
cp .env.example .env.local   # fill in Supabase keys (optional for the public pages)
npm run dev
```

## Database
`supabase/migrations/0001_init.sql` holds the tables, booking rules and access rules:
- `book_session` enforces waiver, age group, SHP-only weekday CCA, capacity (boats and coaches), 24h cut-off, and uses Discover sailing entries first.
- `cancel_booking`: 24h+ entry back; late entry used; club cancel entry back; offers the place to the waitlist.
- `set_attendance` (instructors): uses the held entry, sends reminders at 2 left and 0 left.
- `cancel_session` (Heads) and `approve_refund` (Heads, unused entries become credit valid 3 months).
`supabase/seed.sql` has placeholder prices and capacities.

## Still to confirm
Prices, age bands, crew per boat and children per coach, rental length, whether credit can pay for rentals, the payment gateway, and the brand name (Ignite @ wavefront and/or SSA).

## Photos
Stock photos from Wikimedia Commons (credits in the footer and `src/lib/content.ts`). Replace with the club's own before launch.
