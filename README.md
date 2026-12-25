# Galmee Coffee

Every kilo bought, every birr paid and every advance, per farmer, with no arguments.

Part of **Galmee**, business systems for Ethiopian businesses, by Alpha. Mobile-first PWA in Amharic, Afaan Oromo and English. Live at https://galmee-coffee.vercel.app.

## What it does

- Buy: find the farmer, pick the grade, weigh, and see the amount on a large scale readout. Each weighing goes into the open lot for its grade
- Works with no network: weighings wait on the phone and are sent when the connection returns, never twice. The Buy and Today pages open even after the phone is switched on offline
- Farmers: register with farmer number and kebele, search by name, kebele, phone or number
- Farmer statement: every weighing, advance and payment with a running balance; void with a reason
- Advances and payments reduce what is due: due = bought − advances − payments
- Warehouse: stock by grade, lots, close a lot, send it out
- Today and reports: kilos and money by grade for a day, week or Ethiopian month, CSV export
- Seasons: bonus and advance ceiling per kg; printed season opening letters and a season settlement sheet per farmer
- The owner can download every record as one Excel workbook
- An SMS receipt is queued for the farmer after each purchase

Dates are shown in the Ethiopian calendar and stored in the Gregorian calendar.

## Stack

Next.js (App Router), TypeScript, Tailwind, next-intl, Dexie (IndexedDB) for the offline queue, Supabase (Postgres with row-level security per business), deployed on Vercel.

## Local setup

```sh
cp .env.example .env.local   # public Supabase URL and publishable key
npm install
npm run dev
```

The service worker (`public/sw.js`) only registers in a production build (`npm run build && npm start`).

## Environment variables

| Name | Where | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | app | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | app | Publishable key only; the service-role key is never used here |
| `SENTRY_DSN` | Vercel (server, optional) | Sends server errors to Sentry (`src/instrumentation.ts`): error, stack, route and path only, never cookies, query strings or form data. Unset means nothing is sent |
| `GALMEE_PAY_TO` | Vercel (server, optional) | The name and Telebirr number subscriptions are paid to. While it is unset the subscription page shows no payment steps |

SMS and Telegram credentials live only in Supabase Edge Function secrets.

## Checks

```sh
npm run lint
npm test
npm run build
npm run screenshots   # with `npx next start -p 3123` running
```

Database changes live in `supabase/migrations/` (tables start with `cf_`). `supabase/tests/cf_rls_test.sql` and `cf_seasons_test.sql` are the cross-tenant tests; they roll themselves back and report through their final message.

## Deploy

The GitHub repository is linked to Vercel: every push to `main` deploys to production.

See `ROADMAP.md` for progress.
