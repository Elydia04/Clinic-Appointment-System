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

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |

## Stack

React 19 · Vite · Tailwind CSS 4 · React Router 7 · Zustand · Supabase
