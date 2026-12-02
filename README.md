# Clinic Appointment System

Web app where patients browse doctors and book appointments, and admin/staff manage doctors, availability, and approve or reject bookings. Auth and data are handled by Supabase.

Auth, data and all server-side rules live in Supabase; `supabase/schema.sql` is the source of truth for the database.

## Getting started

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Supabase project URL and anon key.
3. Run `supabase/schema.sql` in the Supabase SQL Editor (safe to re-run).
4. `npm run dev`

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |

## Stack

React 19 · Vite · Tailwind CSS 4 · React Router 7 · Zustand · Supabase
