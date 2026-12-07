---
name: run-clinic-appointment-system
description: Run, start, drive, screenshot, or test the Clinic Appointment System (React + Vite + Supabase). Use when asked to launch the app, log in as a patient or staff user, click through a flow (booking, rescheduling, approving requests, recurring slots, notifications), take a screenshot of a page, check the browser console, or run the lint/build/database tests.
---

Start the Vite dev server, then drive it in a headless, locally installed Chrome
with `.claude/skills/run-clinic-appointment-system/driver.mjs`: a small
line-based command script (log in, navigate, click, fill, screenshot). There is
**no local backend**. The app talks to the **live Supabase project** in
`.env.local`, so every click is real data.

All paths are relative to `CAS/` (the folder with `package.json`). Verified on
Windows 11 in Git Bash with Node 24 and installed Chrome.

## Prerequisites

- Node + npm, and Google Chrome installed (the driver uses it through
  `playwright-core`; nothing is downloaded).
- `.env.local` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (copy
  `.env.example`).
- The current `supabase/schema.sql` applied to that project (SQL Editor; safe to re-run).
- One patient account and one staff account. Credentials come from env vars and
  are never written to files:

```bash
export CAS_PATIENT_EMAIL='...' CAS_PATIENT_PASSWORD='...'
export CAS_STAFF_EMAIL='...'   CAS_STAFF_PASSWORD='...'
```

## Setup

```bash
npm install
```

Is the live database on the current schema? A newer function should exist and
refuse signed-out callers:

```bash
set -a; . ./.env.local; set +a
curl -s -X POST "$VITE_SUPABASE_URL/rest/v1/rpc/appointment_status_counts" -H "apikey: $VITE_SUPABASE_ANON_KEY" -H "Content-Type: application/json" -d '{}'
```

`permission denied for function ...` (42501) means applied. `PGRST202 ... Could
not find the function` means re-run `supabase/schema.sql`.

## Run (agent path)

1. Start the dev server on a fixed port (keeps clear of a human's 5173):

```bash
(npm run dev -- --port 5199 --strictPort > /tmp/cas-dev.log 2>&1 &)
timeout 40 bash -c 'until curl -sf http://localhost:5199 >/dev/null; do sleep 1; done' && echo up
```

2. Drive it. Pipe commands to the driver:

```bash
node .claude/skills/run-clinic-appointment-system/driver.mjs <<'EOF'
as staff
nav /admin/requests
wait Appointment requests
texts [role=tab]
click Completed
shot staff-requests-completed
nav /admin/schedule
click Add recurring
wait Add recurring slots
shot staff-recurring-modal
click Cancel
as patient
nav /appointments
wait My appointments
click Notifications
shot patient-bell
errors
EOF
```

Screenshots land in `.claude/skills/run-clinic-appointment-system/shots/`
(git-ignored). **Open them and look.** On the first failing command the driver
saves `shots/_failure.png`, prints `FAILED: ...` and exits 1.

Commands: `as patient|staff` (logs in once, then switches tabs; both stay logged
in side by side), `nav /path`, `click <accessible name>` (exact match, then
starts-with, so `click Completed` hits the "Completed 3" tab), `click-css <sel>`,
`fill <sel> <text>`, `select <sel> <value>`, `wait <text>`, `texts <sel>`,
`attr <sel> <name>`, `sleep <ms>`, `shot <name>`, `errors`. Full reference is at
the top of `driver.mjs`.

Useful selectors: login `#email` `#password`; booking `#details`; reject
`#reject-reason`; schedule `#doctor-select`; recurring `#rec-from` `#rec-to`
`#rec-start` `#rec-end` `#rec-length`; status tabs `[role=tab]`; bell
`button[aria-label^=Notifications]` (label reads `Notifications, N unread`).

3. Stop it (Windows; `$!` is only npm's wrapper):

```bash
pid=$(netstat -ano | grep ':5199 ' | grep LISTENING | awk '{print $5}' | head -1); taskkill //PID $pid //T //F
```

## Run (human path)

`npm run dev`, then open http://localhost:5173 and sign in.

## Test

```bash
npm run lint
npm run build
npm run test:db
```

`test:db` runs `supabase/schema.sql` in PGlite (in-process Postgres) against a
stand-in for Supabase auth and checks every RLS/trigger rule as anon, patient,
staff and no-user (53 checks). It never touches the live project. Run it after
any schema change, **before** pasting the schema into Supabase.

## Gotchas

- **Everything writes to production data.** Label anything you create (e.g. put
  "Walkthrough test" in the booking details) and tell the user what you left
  behind. Slots that have ever been booked **cannot be deleted** (FK
  `on delete restrict`), and appointments have no delete policy, so test bookings
  stay as Cancelled or Rejected history.
- **Bookings need 2 hours' notice** (enforced in the database). To test booking,
  first create far-future slots as staff (`Add recurring`, one day, e.g. 09:00–10:00
  at 30 minutes = 2 slots), then book them as the patient. On `/book/<doctorId>` a
  slot button's text starts with the date, e.g. `Feb 1`.
- **Date inputs:** `fill #rec-from 2027-02-01` works even though Chrome displays
  `01/02/2027`. Always fill `yyyy-mm-dd`.
- **Check where login lands.** The driver prints `logged in as staff -> /admin`.
  Staff landing on `/home` means a regression in `applySession`'s race guard
  (`src/store/useAuthStore.js`): Supabase fires its own `SIGNED_IN` right after
  `signInWithPassword`, which supersedes Login's call.
- **Notifications are live** (Supabase Realtime). After staff approve or reject,
  the patient's bell and card update without a reload, so don't `nav` to force
  it if you're testing realtime.
- Status badges show `Pending`/`Rejected`/… (not raw codes), and the
  "Rescheduled" tag appears on both the patient card and the staff request.

## Troubleshooting

- `FAILED: start with \`as patient\` or \`as staff\``: the first command must log in.
- `FAILED: locator.waitFor: Timeout 15000ms exceeded`: the text never appeared.
  Look at `shots/_failure.png`; most often the page shows an error from a missing
  database function (schema not re-applied, see Setup).
- `Could not find the function public.<name>` (PGRST202) in the console or the curl
  probe: the live project is on an older schema. Re-run `supabase/schema.sql`.
- The background dev-server task reports `exit code 1` after the stop command:
  expected, since it was killed.
