# Clinic Appointment System

Web app with two user types: **patient** and **admin/staff**. Patients browse doctors and book appointments; staff manage doctors, availability and approve/reject bookings.

## Source of truth

The full spec (flows, routes, status lifecycle, data model, API table, store layout) is in `docs/clinic-appointment-flowchart.md`. Read it before building or changing any feature, and keep it updated when behavior changes. Diagrams are Mermaid.

## Stack

- React + Tailwind CSS (UI)
- React Router DOM (routing, protected routes)
- Zustand (global state, auth store persisted)
- Axios (single instance in `src/api/`, interceptor attaches token, handles 401)
- React Hooks (`useState` / `useEffect`)

## Rules to follow

- Roles: `patient`, `admin`, `staff`. Admin and staff share the `/admin/*` routes.
- Route guards read `useAuthStore`. Logged-in users never see `/login` or `/register`. Unknown routes show a 404 page.
- Appointment statuses: `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `COMPLETED`. New bookings are always `PENDING`. `PENDING` and `APPROVED` hold the slot; `REJECTED` and `CANCELLED` release it.
- Check slot availability in the UI **and** on the server (return `409` if taken).
- Rejection requires a reason. Deleting a doctor with upcoming PENDING/APPROVED appointments is blocked.
- Every API call needs loading, success and error states in the UI. A `401` clears the auth store and redirects to `/login`.
- Never trust frontend role checks alone. The backend must verify token and role on every endpoint.
- Follow the folder structure in the spec (`src/api`, `src/store`, `src/routes`, `src/pages/{public,patient,admin}`, `src/components`, `src/hooks`).

## Working style

- Build one flow at a time, in this order: auth, routing guards, doctors + availability (admin), booking (patient), approvals (admin), cancellation, profile.
- Keep components small and reuse shared components (Button, Modal, FormField, Toast, Loader).
