# Reviewer Brief — Clinic Appointment System

**Course:** DCIT 26 — Application Development and Emerging Technologies 2
**Deliverable:** Final Laboratory / Lecture Final Examination (1st Semester, SY 2026-2027)
**System:** Clinic Appointment System (React + Vite + Tailwind + Supabase)
**Purpose of this file:** paste this whole file into Claude and ask it to generate a
print-ready reviewer (PDF). It contains the rubric, the project evidence, an honest
pass/fail self-assessment, and the content that belongs in the reviewer.

---

## 0. Instructions for Claude (read this first)

You are helping a student produce a **reviewer** (study guide) as a **PDF** for their
DCIT 26 final examination. The project is already built; do not invent features,
routes, libraries, or files that are not described below. Every claim you make must
come from this brief.

**Output format**
1. Produce a single **print-ready A4 document**. Prefer generating a real PDF if you
   have PDF tooling; otherwise produce one self-contained HTML file with
   `@page { size: A4; margin: 18mm }` and "Save as PDF" instructions.
2. Target **20–26 pages**, 11pt body, 1.35 line height, page numbers, and a table of
   contents with page references.
3. Use tables for the rubric scorecard, user roles, routes, technology map, and QA
   checklist. Use monospace blocks (9–9.5pt) for code snippets.
4. Put a small header on every page: subject + system name.
5. Use the student's voice ("we built", "our system") — it is a reviewer for an oral
   defense, not vendor documentation.

**Content rules**
- Keep the **honest projected scorecard** in section 1. Label it as a projection, not
  a guaranteed grade, and keep the risk notes. Do not hide the Axios gap.
- Do not claim the app has automated tests, CI, or a live deployment URL — it does not
  have those yet. Those are listed as action items.
- Do not add screenshots unless the student supplies them; leave labelled placeholders
  like `[Screenshot: booking confirm step]`.
- Keep all file paths exactly as written in this brief.

**Suggested structure**
1. Cover page (course, system, group names placeholder, date)
2. How to use this reviewer + projected scorecard
3. System understanding: purpose, users, roles, features
4. Blueprint: flowchart, routes, status lifecycle, data model, data flow
5. Functionality walkthrough (what happens on each screen)
6. React technologies: Hooks, React Router DOM, Zustand, Axios, Tailwind
7. Code quality, validation, error handling, responsive design
8. Live demo script (timed, mapped to rubric)
9. Defense Q&A with model answers
10. Pre-submission checklist + QA test cases

---

## 1. Projected scorecard (honest self-assessment)

Total rubric: **200 points**. Projection assumes a clean demo, the reviewer is studied,
and the two action items below are completed.

| Criterion | Points | Projected | Status | Why |
|---|---|---|---|---|
| System understanding & content | 30 | 29 | Pass | Clear purpose, 3 roles, documented flows |
| Delivery | 10 | 8 | At risk until deployed | Build works, Vercel config ready, URL not yet recorded |
| System flowchart / blueprint | 30 | 28 | Pass | 7 Mermaid diagrams, route table, ERD, status lifecycle |
| Functionality & implementation | 30 | 27 | Pass | Auth, roles, booking, approvals, cancellation, CRUD all wired |
| React technologies — explanation | 20 | 18 | Pass | Can explain each; Axios answer must be worded carefully |
| React technologies — implementation | 30 | 22 | **Gap** | Axios instance exists but live data uses the Supabase SDK |
| Presentation & participation | 20 | 18 | Depends on group | Script included in section 8 |
| Code quality & design | 30 | 28 | Pass | 9 shared components, consistent structure, lint/build clean |

**Projected total: ~178/200 (89%).** The two easy wins are (a) deploying to Vercel and
putting the URL in the PDF, and (b) closing the Axios implementation gap described in
section 6.4 (worth up to +8 points if done properly).

---

## 2. System understanding (30 pts)

### 2.1 Purpose

A web-based clinic appointment system. Patients browse doctors, see available time
slots, and request appointments. Clinic staff manage the doctor roster and availability,
then approve or reject requests. It replaces manual/phone booking and prevents double
booking.

### 2.2 Users and roles (3 roles — requirement is at least 2)

| Role | Can do | Cannot do |
|---|---|---|
| **Patient** | Register, log in, browse doctors, view slots, book an appointment, view own appointments, cancel own pending/approved appointment, edit own profile | Open `/admin/*`, see other patients' appointments, change own role, approve own booking |
| **Admin** (`admin`) | Everything staff can do; full management access | — |
| **Staff** (`staff`) | Dashboard, manage doctors, manage availability, approve/reject requests, cancel appointments | — (shares the `/admin/*` area with admin) |

Access is enforced in three layers:
1. **Routing** — `ProtectedRoute` (must be logged in) and `RoleRoute` (role gate)
   wrap the patient and admin route trees.
2. **Database RLS** — row-level policies per table in `supabase/schema.sql`.
3. **Database triggers** — block privilege escalation and unsafe deletes.

This three-layer answer is important in the defense: React guards are UX only; the
database is the real enforcement (the spec says exactly this).

### 2.3 Main functionalities

1. **Authentication** — register (patient), login, session persistence, logout, role-based landing page.
2. **Doctor browsing** — searchable list, profile with bio/specialty, open slots.
3. **Booking** — pick slot + reason (specialty-based tags + free text), review, confirm. New bookings are always `PENDING`.
4. **Appointment tracking** — upcoming/past list with status badges and rejection reasons.
5. **Cancellation** — only `PENDING`/`APPROVED` and not in the past; releases the slot.
6. **Admin dashboard** — live pending count and shortcuts.
7. **Manage doctors** — add, edit, delete; delete blocked when upcoming active bookings exist.
8. **Manage availability** — create/edit/delete slots; booked slots locked; overlaps rejected.
9. **Approve / reject requests** — filter by status; rejection requires a reason.

### 2.4 Appointment status lifecycle

```
PENDING ──approve──> APPROVED ──date passes──> COMPLETED
   │                    │
   ├──reject──> REJECTED (reason required)
   └──cancel──> CANCELLED        APPROVED ──cancel──> CANCELLED
```

Slot rules: `PENDING` and `APPROVED` **hold** the slot; `REJECTED` and `CANCELLED`
**release** it; `COMPLETED` is terminal.

---

## 3. System flowchart / blueprint (30 pts)

The blueprint is `docs/clinic-appointment-flowchart.md` (Mermaid, 7 diagrams):

| Section | Diagram |
|---|---|
| 1 | Patient user flow (browse → book → track → cancel → profile → logout) |
| 2 | Login / register / authentication (validation → API → role redirect) |
| 3 | Main process: book an appointment (double slot check, `PENDING`) |
| 4 | Admin/staff flow (doctors, availability, approve/reject, logout) |
| 5 | Navigation flow (React Router guards, 404, logged-in redirects) |
| 6 | Data/API flow (component → Axios → token check → DB → store → re-render) |
| 7 | Appointment status lifecycle (state diagram) |
| 8 | Entity-relationship diagram (USER, DOCTOR, AVAILABILITY_SLOT, APPOINTMENT) |

**How to present it:** start at the START stadium, follow one patient path end-to-end,
point out the Yes/No diamonds, then the admin path, then the navigation guard diagram.
State that every flow has an explicit END (logout for menu loops) and every failure
path routes somewhere (validation error, 401 → login, 409 → choose another slot).

### 3.1 Route table (implemented in `src/App.jsx`)

| Access | Route | Page |
|---|---|---|
| Public | `/login` | Login |
| Public | `/register` | Register |
| Patient | `/home` | Homepage |
| Patient | `/doctors` | Doctors list |
| Patient | `/doctors/:id` | Doctor profile + availability |
| Patient | `/book/:doctorId` | Book appointment |
| Patient | `/appointments` | My appointments |
| Patient | `/profile` | My profile |
| Admin/Staff | `/admin` | Dashboard |
| Admin/Staff | `/admin/doctors` | Manage doctors |
| Admin/Staff | `/admin/schedule` | Manage availability |
| Admin/Staff | `/admin/requests` | Appointment requests |
| Any | `*` | 404 page |

Logging out, or any `401`, clears the Zustand auth state and redirects to `/login`.
Logged-in users are redirected away from `/login` and `/register`.

### 3.2 Data model (Supabase / Postgres)

```
profiles 1─┬─< appointments >─┬─ doctors
           │                  │
           └──(auth user)     └──< availability_slots
```

- `profiles` (id = auth user id, name, email, phone, role)
- `doctors` (name, specialty, bio, avatar_url)
- `availability_slots` (doctor_id, starts_at, ends_at)
- `appointments` (user_id, doctor_id, slot_id, reason, status, rejection_reason)

Key constraints:
- Unique partial index: one `PENDING`/`APPROVED` appointment per slot → prevents double booking.
- Exclusion constraint: no overlapping slots for the same doctor.
- Check: `REJECTED` requires a non-empty `rejection_reason`.
- FKs are `ON DELETE SET NULL` for doctors so history survives, plus a trigger blocks deleting a doctor with upcoming active bookings.

### 3.3 Data flow statement (for the API question)

"Every screen follows the same loop: React state sets `loading`, the store calls the
data layer, the database returns JSON, Zustand updates, the component re-renders with
`loading = false`. Errors go to one place — the store normalizes database error codes
(`23505` taken slot → 409, `23P01` overlap, `P0001` guarded delete) and the UI shows a
toast or inline message. A `401` clears the auth store and redirects to `/login`."

---

## 4. Functionality walkthrough (30 pts)

Prepare this as the demo order. Each step names the screen and what the examiner
should see.

1. **Register** `/register` — validation (required fields, valid email, 8+ chars), success → login. New accounts are `patient`.
2. **Login** `/login` — wrong password shows an error; patient lands on `/home`, staff/admin lands on `/admin`. Browser refresh keeps the session.
3. **Route guards** — as a patient, type `/admin` → redirected to `/home`. Logged out, type `/home` → `/login`. Unknown URL → 404 with a role-aware home link.
4. **Browse doctors** `/doctors` — search by name/specialty; open a profile.
5. **Book** `/doctors/:id` → `/book/:id` — pick an open slot, choose reason tags + optional details, review, confirm. Result is `PENDING`. If the slot was just taken, the UI refreshes slots and asks the patient to pick another (server returns a unique violation, mapped to 409).
6. **My appointments** `/appointments` — status badges, reason, time; cancel a pending/approved future visit; past visits show as `COMPLETED`.
7. **Admin dashboard** `/admin` — pending count.
8. **Manage doctors** `/admin/doctors` — add, edit; try deleting a doctor with an upcoming active booking → blocked by the database and shown as a readable error.
9. **Manage availability** `/admin/schedule` — add a slot, then try an overlapping one → rejected; booked slots show "Held" and cannot be edited/deleted.
10. **Requests** `/admin/requests` — filter tabs; approve moves to `APPROVED`; reject opens a modal and requires a reason.
11. **Profile** `/profile` — edit name/phone/email, save, **refresh the page and show the name persisted**.
12. **Logout** — confirmation modal, session cleared, back to `/login`.

**Planned QA (do this before submission):** run the same steps on the deployed Vercel
URL at 320px, 768px, 1024px, and 1440px widths.

---

## 5. React technologies — explanation (20 pts)

Answer pattern: *name the technology → say exactly where it is used → say why it was
chosen → show the file.*

### 5.1 React Hooks

- `useState` — every form, loading flag, modal open/close, selected slot, filter tab, search text (~54 usages).
- `useEffect` — fetch data on mount and when the route param changes (doctor id, etc.); register/unregister listeners (menu, modal escape key).
- `useMemo` — derived lookups (selected doctor in the schedule page).
- `useRef` — menu DOM reference and previous-path tracking in the account menu.
- Hooks drive all dynamic UI: validation errors, toast triggers, step switching between "select" and "confirm" in booking.

### 5.2 React Router DOM

- `BrowserRouter`, `Routes`, `Route` with nested layout routes.
- `Outlet` renders the shared `AppShell` (sidebar + header) around both portals.
- `Navigate` handles redirects: logged-out → `/login`, logged-in away from public pages, wrong role → own home, `/` → `/home`.
- `NavLink` drives active navigation styling; `Link` for in-page links.
- `useNavigate`, `useParams` (`/doctors/:id`, `/book/:doctorId`), `useLocation` (passing a preselected slot via route state).
- Three guard components: `ProtectedRoute`, `PublicOnlyRoute`, `RoleRoute`.

### 5.3 Zustand

- Four stores: `useAuthStore`, `useDoctorStore`, `useAppointmentStore`, `useToastStore`.
- `useAuthStore` is wrapped in `persist` (localStorage key `auth-storage`) and stores `user` + `token`, with `login()` / `logout()`.
- Stores own server state so pages stay small: doctors list, selected doctor, availability, my appointments, pending requests, admin list, toasts.
- Components subscribe with selectors, e.g. `useAuthStore((s) => s.user)`, so only the needed slice re-renders.

### 5.4 Axios — answer carefully (see risk note)

The axios instance is `src/api/client.js`: `baseURL = VITE_API_URL || '/api'`, a request
interceptor that attaches `Authorization: Bearer <token>` from the auth store, and a
response interceptor that on `401` calls `logout()` and redirects to `/login`. The
doctor and appointment stores contain Axios calls for every REST operation.

**Honest status:** the live app currently reads/writes through the Supabase JavaScript
client, which also handles the token refresh. Axios remains the prepared REST layer.
Say: *"Our API layer is an Axios instance with token and 401 interceptors; because we
used Supabase, its client currently performs the queries. Moving the calls to Axios
against Supabase's REST endpoints is the remaining integration step."* Do **not** claim
Axios is used for live data unless the project is updated (section 6.4).

### 5.5 Tailwind CSS

- Tailwind v4 via `@tailwindcss/vite`.
- Design tokens in `src/index.css` with `@theme` (clinic teal palette, surface/border/text colors, status colors).
- Utility-first styling in every component; responsive prefixes (`sm:`, `md:`, `lg:`, `xl:`) for phone → tablet → desktop.
- Custom keyframe animations (fade-up, scale-in, floats) plus `prefers-reduced-motion` support.
- Reusable component classes keep markup consistent (Button variants, Modal sizes, StatusBadge colors).

---

## 6. React technologies — implementation (30 pts)

### 6.1 Evidence map

| Requirement | Implementation | File |
|---|---|---|
| Hooks | Forms, effects, refs, memos across all pages | `src/pages/**` |
| Router | 13 routes + guards + nested layouts | `src/App.jsx`, `src/routes/*` |
| Zustand | 4 stores, persisted auth | `src/store/*` |
| Axios | Instance + interceptors + REST calls in stores | `src/api/client.js`, stores |
| Tailwind | Theme tokens, responsive utilities, animations | `src/index.css`, all components |
| Roles | Patient vs admin/staff guards + RLS | routes + `schema.sql` |
| Validation / errors | Field validation, toasts, inline errors, DB error mapping | forms + `src/lib/dbErrors.js` |
| CRUD | Doctors, slots, appointments, profile | stores + pages |

### 6.2 Code snippets to include in the PDF

**Axios instance (`src/api/client.js`)**

```js
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' })

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  },
)
```

**Persisted auth store**

```js
export const useAuthStore = create(persist(
  (set) => ({
    user: null, token: null, hasHydrated: false,
    login: ({ user, token }) => set({ user, token }),
    logout: () => set({ user: null, token: null }),
  }),
  { name: 'auth-storage', partialize: (s) => ({ user: s.user, token: s.token }) },
))
```

**Role guard (`RoleRoute` skeleton)**

```jsx
if (!hasHydrated) return <Loader label="Please Wait" />
if (!role || !allowedRoles.includes(role)) return <Navigate to={redirectTo} replace />
return <Outlet />
```

**Database guard: only staff can change a role**

```sql
create or replace function public.prevent_role_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_staff() then
    raise exception 'Only clinic staff can change a role.' using errcode = '42501';
  end if;
  return new;
end;
$$;
```

**Database guard: patients may only cancel**

```sql
create policy "appointments cancel own" on public.appointments
for update to authenticated
using (user_id = auth.uid() and status in ('PENDING','APPROVED'))
with check (user_id = auth.uid() and status = 'CANCELLED');
```

**Double-booking prevention**

```sql
create unique index appointments_active_slot_uidx
  on public.appointments(slot_id)
  where status in ('PENDING','APPROVED');
```

### 6.3 What is genuinely implemented

- Working Supabase Auth (register, login, session restore, logout).
- 3 roles with different landing pages and permissions, enforced by routes + RLS + triggers.
- Full booking lifecycle with server-side conflict detection and status rules.
- Doctor and slot CRUD with delete/overlap guards.
- Validation on every form and error/loading/success states for every API call.
- Responsive layout, custom design system, animations with reduced-motion fallback.
- `npm run build` and `npm run lint` both pass.

### 6.4 Known gap: Axios is not on the live data path (be honest, then fix if possible)

The rubric asks for API communication using Axios. Today the app uses
`@supabase/supabase-js`, whose client does the HTTP itself. Axios exists with
interceptors and REST calls in the stores, but those calls are the fallback branch.

**Recommended fix before submission (optional, do only if time allows):** point Axios
at Supabase's REST API and use it for at least the appointment or doctor queries:

```js
const api = axios.create({
  baseURL: `${import.meta.env.VITE_SUPABASE_URL}/rest/v1`,
  headers: {
    apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    Authorization: `Bearer ${useAuthStore.getState().token}`,
  },
})
// GET /doctors?select=*&order=name
// PATCH /appointments?id=eq.42   body: { status: 'CANCELLED' }
```

RLS still applies because the request carries the user's access token. Note: the auth
token must be refreshed (Supabase handles refresh; the interceptor should read the
current session token). If this is not done, use the honest wording in 5.4 and accept
that the implementation criterion may lose points.

---

## 7. Code quality & design (30 pts)

- **Structure matches the spec:** `api/`, `store/`, `routes/`, `pages/{public,patient,admin}`, `components/`, `lib/`.
- **9 shared components:** Button, Modal, FormField, Loader, Toast, StatusBadge, AppShell, AuthLayout, Logo — reused instead of duplicated markup.
- **Small pages:** pages compose store actions and shared components; data access lives in stores, not in JSX.
- **Consistent naming/casing** (camelCase code, snake_case database, explicit mapping helpers).
- **Validation** is per-form and inline; **errors** are normalized once (`src/lib/dbErrors.js`) instead of leaking raw Postgres text.
- **Accessibility basics:** labels tied to inputs via `htmlFor`, `aria-label` on icon buttons, `role="status"` for toasts/loaders, Escape closes modals.
- **Responsive:** `min-h-dvh`, safe-area insets, 16px mobile inputs (no iOS zoom), collapsible sidebar → horizontal nav on small screens, scrollable modals.
- **Clean repo:** no unused assets, env files ignored, schema and flowchart documented.
- **Limitations to admit if asked:** no automated tests yet; bundle is one ~700 kB chunk (code splitting is a future improvement); Supabase is the backend rather than a custom Node server.

---

## 8. Live demo script (20 pts presentation)

Suggested 10–12 minutes, one speaker per section (all members must participate).

| Min | Speaker | Section | What to show |
|---|---|---|---|
| 0–1 | A | Purpose & users | One sentence: patients book, staff manage. Name the 3 roles. |
| 1–3 | B | Blueprint | Open the flowchart; trace one patient path and one admin path. |
| 3–5 | C | Auth & guards | Register → login → refresh → try `/admin` as patient. |
| 5–7 | D | Booking | Search doctor → pick slot → book → see `PENDING`. |
| 7–9 | E | Admin | Approve one, reject one with reason, show held slot. |
| 9–10 | F | Cancel & profile | Cancel, then edit profile and refresh to prove persistence. |
| 10–11 | G | Technologies | Hooks, Router, Zustand, Axios, Tailwind — one example each. |
| 11–12 | All | Q&A | Use the answers below. |

Demo prep:
- Pre-create one patient and one staff account (see checklist) and have data ready.
- Have the deployed URL and the local dev server as backup.
- Keep the flowchart open in a second tab.

---

## 9. Defense Q&A — model answers

**Q: Why Supabase instead of a custom backend?**
It gives us Postgres, authentication, and row-level security without building and
hosting a separate server. Authorization is still enforced server-side by RLS policies
and triggers, not just by React.

**Q: How do you stop a patient from opening the admin area?**
Three layers: `RoleRoute` redirects in the UI, RLS policies restrict what the token can
read/write, and triggers block sensitive changes like role escalation.

**Q: How do you prevent double booking?**
A partial unique index allows only one `PENDING`/`APPROVED` appointment per slot. The
UI checks first for a good experience; if two users race, the second insert fails. We
map that database error to a 409-style message and refresh the slot list.

**Q: Why are new bookings `PENDING`?**
The clinic must approve requests. `PENDING` and `APPROVED` hold the slot, so nobody else
can take it while staff decide. Rejection or cancellation releases it.

**Q: How is the login session kept after refresh?**
Supabase stores the session; Zustand's `persist` keeps the user and token in
localStorage; on load we restore the session from Supabase and rebuild the user from
the `profiles` row, not stale metadata.

**Q: What happens on a 401?**
The Axios response interceptor clears the auth store and redirects to `/login`; the
Supabase client also refreshes tokens automatically.

**Q: Where do you use Zustand instead of local state?**
Anything shared across pages or needed after navigation: the signed-in user/token,
doctor list, selected doctor, availability, appointments, pending requests, toasts.
Form fields and modals stay in `useState`.

**Q: How do you validate input?**
Client-side per form (required fields, email format, password length, end time after
start time, rejection reason) and server-side constraints (not-null, check constraints,
unique indexes, triggers) so direct API calls cannot bypass the rules.

**Q: How do you handle deleting a doctor who has appointments?**
The UI warns and the database trigger blocks deletion only when the doctor has upcoming
`PENDING`/`APPROVED` visits. Past visits are preserved by setting the appointment's
doctor reference to null instead of deleting history.

**Q: What would you improve with more time?**
Automated tests, code splitting, email notifications, a custom Axios REST layer (and
moving the remaining Supabase SDK calls onto it), and pagination for large lists.

---

## 10. Pre-submission checklist

- [ ] Run `supabase/schema.sql` on the Supabase project used by the deployed build.
- [ ] Deploy to Vercel; add the URL to the reviewer/PDF and test it on a phone.
- [ ] Verify `vercel.json` SPA rewrite so deep links like `/admin/requests` work after refresh.
- [ ] Create demo accounts: 1 patient, 1 staff. Promote the staff account with:
      `update public.profiles set role = 'staff' where email = 'staff@example.com';`
- [ ] Confirm both demo emails (Supabase email confirmation) so login is instant.
- [ ] Seed 2–3 doctors with several future slots, one past approved visit, one rejected visit (the demo doctor is already in the database).
- [ ] Run the 12-step walkthrough once on the deployed URL.
- [ ] Export the Mermaid diagrams to images for the slides/PDF.
- [ ] Assign each member a section in the demo script.

### QA test cases

| # | Test | Expected |
|---|---|---|
| 1 | Register with short password | Inline error, no account created |
| 2 | Login wrong password | Error message, stays on login |
| 3 | Visit `/admin` as patient | Redirect to `/home` |
| 4 | Visit `/home` logged out | Redirect to `/login` |
| 5 | Unknown URL | 404 page with correct home link |
| 6 | Book a slot | Status `PENDING`, slot shows as held |
| 7 | Book the same slot as another patient | Friendly "slot taken", slot list refreshes |
| 8 | Reject without reason | Blocked in modal; database also rejects |
| 9 | Delete doctor with upcoming booking | Blocked with readable message |
| 10 | Add overlapping slot | Rejected |
| 11 | Cancel approved future visit | Status `CANCELLED`, slot free again |
| 12 | Edit profile, refresh | New name persists |
| 13 | Deployed deep link refresh | Page loads (SPA rewrite) |
| 14 | 320px / 768px / 1024px widths | No horizontal scroll, usable nav |

---

## 11. Final prompt to paste after this brief

> Using the brief above as the single source of truth, create the reviewer PDF.
> Requirements: A4, print-ready, 20–26 pages, table of contents with page numbers,
> the honest projected scorecard, the rubric-by-rubric evidence, the defense Q&A
> verbatim, the demo script, and the checklists. Keep the Axios gap clearly labelled.
> Do not invent features, screenshots, test results, or a deployment URL. If PDF
> generation is unavailable, output one self-contained HTML file with A4 print CSS and
> tell me to use "Save as PDF".
