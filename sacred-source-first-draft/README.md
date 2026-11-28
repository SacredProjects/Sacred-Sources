# Sacred Source

Dated, evidence-backed test results for farms, market vendors and water sources in Northern Thailand.
Each customer site gets one QR code that opens a live page of the tests it passed.

This is the **first draft**. It runs, builds and passes its tests, but it has not been used in the field yet.

## What's in the repo

| Folder | What it is |
| --- | --- |
| `apps/web` | Next.js website: QR pages (`/v/<code>`), search, sign-up, "Report a problem", staff console, printable QR stickers |
| `apps/field` | Expo (React Native) app for inspectors: offline inspections, camera evidence with SHA-256 hashes, GPS, water consent photo, outbox and sync |
| `packages/core` | Shared rules: Verified / Test overdue / Unverified, validity per kit, kit rotation, Thai/English language choice, Buddhist Era dates |
| `supabase` | Database schema, access rules, public functions and seed data (kits and testing levels) |

## See it live in 10 minutes (demo mode, no database)

The website runs with built-in sample data when no database is configured.

1. Create a new repository on GitHub and upload this folder (or `git push` it).
2. Go to [vercel.com](https://vercel.com), sign in with GitHub, click **Add New → Project** and pick the repository.
3. Set **Root Directory** to `apps/web`. Leave everything else as it is and click **Deploy**.
4. Open the address Vercel gives you, then try:
   - `/v/demo-farm` — a Level 3 certified organic farm, Verified
   - `/v/demo-vendor` — a Level 1 market vendor whose test is overdue
   - `/v/demo-well` — a household well with consent, showing a failed arsenic result
   - `/console` — the staff console with sample data
   - `/console/qr/demo-vendor` — a printable QR sticker

The page opens in Thai on a Thai phone and English on anything else. The TH/EN button switches and remembers.

## Go live with a real database

1. Create a project at [supabase.com](https://supabase.com) (choose the Singapore region).
2. In **SQL Editor**, run these files in order: `supabase/migrations/0001_init.sql`, `supabase/migrations/0002_access_and_functions.sql`, `supabase/seed.sql`.
3. In **Authentication → Users**, add each staff member with an email and password. Then in the SQL Editor add them as staff:
   ```sql
   insert into app_user (id, display_name, inspector_code, role)
   values ('<user id from the Users page>', 'Name', 'SS-01', 'inspector');   -- or 'reviewer' / 'admin'
   ```
4. Add kit lots as you buy kits (lot number, expiry, cost per test):
   ```sql
   insert into kit_lot (kit_id, lot_number, expires_on, cost_per_test_thb)
   select id, 'GT-2611', '2027-06-30', 20 from test_kit where code = 'GT';
   ```
5. In Vercel, **Settings → Environment Variables**, add the values from `apps/web/.env.example`:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase **Project Settings → API**),
   `NEXT_PUBLIC_SITE_URL` (your domain, used inside QR codes) and `NEXT_PUBLIC_LINE_OA_ID`. Redeploy.
6. In Supabase **Authentication → URL Configuration**, add `https://<your-domain>/auth/callback` as a redirect URL, so staff can sign in to `/console` by email link.

## Run the field app on an Android phone

1. Install [Node.js 20+](https://nodejs.org) and the **Expo Go** app on the phone.
2. In `apps/field`, copy `.env.example` to `.env` and fill in the two Supabase values.
3. Run `npm install` then `npm start` inside `apps/field`, and scan the QR code shown with Expo Go.
4. Sign in with a staff email and password while you have signal. After that the app works offline;
   saved inspections wait in the Outbox and upload when there's signal.

For a real install without Expo Go, build an APK with `npx eas build -p android --profile preview` (needs a free Expo account).

## Run everything on your computer

```bash
npm install          # web app and shared rules
npm test             # 16 tests for the status, expiry and rotation rules
npm run dev          # website at http://localhost:3000 (demo mode)
```

## How the main rules work

- **One code per site.** The QR points to `/v/<code>` and never changes. The page shows name, stall photo, market, stall number and products, so a copied code is easy to spot.
- **Live status.** The page reads the database on every scan. A failed visit or a lapsed test shows on the next scan, with nothing to reprint.
- **Verified / Test overdue / Unverified.** The every-visit kit (GT) is valid for the customer's window (30 days, or 60 for slow or remote sites). For 15 days after it ends the page shows "Test overdue", then Unverified. Rotating kits are valid for one full rotation.
- **No cherry-picking.** If any test in the latest visit failed, the whole page is Unverified and no test list is shown. Failures go privately to the customer.
- **Water exception.** With the owner's signed consent (form WC-1.0), water results are public, failures included.
- **What wasn't tested.** Every page lists the groups the customer's level does not test.
- **Evidence can't be edited.** Inspections, samples, results and judgements are insert-only (the database refuses edits), and every change is written to a hash-chained audit log.
- **Two people per result.** Only a reviewer can approve, never the inspector who did the test, and only after every photo has uploaded.

## Not built yet

- Console screens for scheduling visits, picking kits per visit, managing kit lots, consent records, remediation plans, investigations and regulator referrals (the database tables exist; use the Supabase table editor for now)
- Signing inspections with a device key (the `device_signature` column is ready)
- Map view, vendor-to-farm links, the scan-log flags for copied codes, and the nightly audit-chain check and 12-month scan-log purge (`purge_old_scans()` exists, it just needs scheduling)
- A native Thai speaker's review of all Thai text
- Stall photos: upload to the `site-photos` bucket and set `source.photo_path` for now
