# Clinic Appointment System

Web app where patients browse doctors and book appointments, and admin/staff manage doctors, availability, and approve or reject bookings. Auth and data are handled by Supabase.

Auth, data and all server-side rules live in Supabase; `supabase/schema.sql` is the source of truth for the database.

## Getting started

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Supabase project URL and anon key.
3. Run `supabase/schema.sql` in the Supabase SQL Editor (safe to re-run). It also schedules a `pg_cron` job (every 15 min) that marks finished visits COMPLETED and unanswered past requests EXPIRED; if the SQL Editor warns that it could not, enable **pg_cron** under Database → Extensions and run the file again.
4. `npm run dev`

Every new account is a patient. To make someone staff, have them register, then run in the SQL Editor:

```sql
update public.profiles set role = 'admin' where email = 'someone@example.com';
```

## Email notifications (optional)

Patients always get in-app notifications (the bell) when a booking is approved, declined, or expires. To also email them:

1. Create a [Resend](https://resend.com) account, verify a sending domain, and create an API key.
2. Deploy the function and set its secrets (Supabase CLI):
   ```sh
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase functions deploy notify-email --no-verify-jwt
   npx supabase secrets set RESEND_API_KEY=... EMAIL_FROM="Clinic <appointments@yourdomain.com>" WEBHOOK_SECRET=<long-random-string> CLINIC_TIMEZONE=Asia/Manila
   ```
3. In the dashboard: Database → Webhooks → Create: table `notifications`, event `INSERT`, type *Supabase Edge Functions* → `notify-email`, and add an HTTP header `x-webhook-secret` with the same `WEBHOOK_SECRET`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |
| `npm run test:db` | Run the database rule tests (local Postgres via PGlite; never touches Supabase) |

## Stack

React 19 · Vite · Tailwind CSS 4 · React Router 7 · Zustand · Supabase
