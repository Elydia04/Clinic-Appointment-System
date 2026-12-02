# Clinic Appointment System - System Flowchart (v2)

Two user types: **Patient / Client** and **Admin / Staff** ("customer" = patient).

**Stack:** React + Tailwind CSS (UI) | React Router DOM (navigation) | Zustand (global state) | Axios (API over HTTPS) | React Hooks (`useState` / `useEffect`)

## Conventions used in every diagram

- Every **decision is strictly Yes / No** (multi-way choices are chained as a sequence of Yes/No questions).
- Every flow has a clear **START** and a clear **END**. Menu-style flows (homepage, dashboard) loop back to their hub until the user logs out, and **logout is their END**.
- Every failure path (invalid input, server error, expired session) is shown and routes somewhere.

| Shape | Meaning |
|---|---|
| Stadium `([ ])` | START / END |
| Rectangle | Page, screen or action |
| Diamond | Decision (Yes / No only) |
| Parallelogram | Data entered by the user |
| Cylinder | Database |
| Double-bar box `[[ ]]` | Hand-off to another section |

| Tech | Responsibility |
|---|---|
| React + Tailwind CSS | UI: pages, buttons, forms |
| React Router DOM | Navigation, protected routes |
| Zustand | Global state: signed-in user, token, shared data |
| Axios | Backend API calls over HTTPS (interceptor adds the token) |
| React Hooks | Local state and side effects |

---

## 1. User Flow (Patient / Client)

Everything starts at the homepage. The patient picks a path (browse doctors, my appointments, profile, or log out). Each path returns to the homepage. The flow ends only on logout.

```mermaid
flowchart TD
    S([START: User opens website]) --> L{"Already logged in?"}
    L -->|No| AUTH[["Login / Register - see Section 2"]]
    AUTH --> H
    L -->|Yes| H["Homepage /home"]

    H --> Q1{"Browse doctors?"}
    Q1 -->|Yes| DL["Doctors list /doctors"]
    DL --> DP["Doctor profile + availability /doctors/:id"]
    DP --> Q2{"Book an appointment?"}
    Q2 -->|Yes| BOOK[["Book appointment - see Section 3"]]
    BOOK --> H
    Q2 -->|No| H

    Q1 -->|No| Q3{"View my appointments?"}
    Q3 -->|Yes| MA["My appointments /appointments - upcoming and past, with status"]
    MA --> Q4{"Cancel an appointment?"}
    Q4 -->|No| H
    Q4 -->|Yes| Q5{"Cancellable? - PENDING or APPROVED and not in the past"}
    Q5 -->|No| E1["Show message: cannot be cancelled"]
    E1 --> MA
    Q5 -->|Yes| Q6{"Confirm cancellation?"}
    Q6 -->|No| MA
    Q6 -->|Yes| CAN["PATCH /api/appointments/:id/cancel"]
    CAN --> DB1[("Status = CANCELLED, slot released")]
    DB1 --> N1["Show success message + notify admin"]
    N1 --> MA

    Q3 -->|No| Q7{"Edit my profile?"}
    Q7 -->|Yes| P["My profile /profile"]
    P --> PF[/"Edit info"/]
    PF --> PV{"Fields valid?"}
    PV -->|No| PE["Show field errors"]
    PE --> PF
    PV -->|Yes| PS["PUT /api/users/me"]
    PS --> DB2[("User updated")]
    DB2 --> N2["Show success message"]
    N2 --> H

    Q7 -->|No| Q8{"Log out?"}
    Q8 -->|No| H
    Q8 -->|Yes| LO["Clear Zustand state + token"]
    LO --> LR["Redirect to /login"]
    LR --> E([END])

    classDef term fill:#0b4aa8,stroke:#0b4aa8,color:#fff;
    classDef dec fill:#fff3cd,stroke:#b58900,color:#000;
    classDef db fill:#0b4aa8,stroke:#0b4aa8,color:#fff;
    class S,E term;
    class L,Q1,Q2,Q3,Q4,Q5,Q6,Q7,Q8,PV dec;
    class DB1,DB2 db;
```

---

## 2. Login, Register and Authentication

Forms are validated in the browser first (React Hooks), then sent to the backend over HTTPS with Axios. On success, user info and token go into Zustand (persisted so a refresh keeps the session). Role decides where the user lands.

```mermaid
flowchart TD
    S([START]) --> A{"Already have an account?"}

    A -->|No| R[/"Register form: name, email, password"/]
    R --> RV{"Fields valid?"}
    RV -->|No| RE["Show field errors"]
    RE --> R
    RV -->|Yes| RP["POST /api/auth/register"]
    RP --> RX{"Email already used?"}
    RX -->|Yes| RM["Show error: email taken"]
    RM --> R
    RX -->|No| RD[("Patient account created")]
    RD --> RS["Show success, go to login"]
    RS --> LF

    A -->|Yes| LF[/"Enter email + password"/]
    LF --> LV{"Fields valid?"}
    LV -->|No| LE["Show field errors"]
    LE --> LF
    LV -->|Yes| LP["POST /api/auth/login (HTTPS)"]
    LP --> LC{"Credentials valid?"}
    LC -->|No| LM["Show error: invalid email or password"]
    LM --> LK{"Too many failed attempts?"}
    LK -->|Yes| LL["Temporarily lock login, show wait message"]
    LL --> X1([END: login blocked])
    LK -->|No| LF
    LC -->|Yes| ST["Save user + token in Zustand (persisted)"]
    ST --> RO{"Role is admin / staff?"}
    RO -->|Yes| AD["Navigate to /admin"]
    RO -->|No| HM["Navigate to /home"]
    AD --> X2([END: signed in])
    HM --> X2

    classDef term fill:#0b4aa8,stroke:#0b4aa8,color:#fff;
    classDef dec fill:#fff3cd,stroke:#b58900,color:#000;
    classDef db fill:#0b4aa8,stroke:#0b4aa8,color:#fff;
    class S,X1,X2 term;
    class A,RV,RX,LV,LC,LK,RO dec;
    class RD db;
```

**Session end (applies everywhere):** Logout, or any `401` from the API, clears Zustand and redirects to `/login` (see Section 6).

---

## 3. Main Process - Book an Appointment

The heart of the system. Availability is fetched from the backend, the patient picks a time, and the slot is checked **twice** (in the UI and again on the server) so two people cannot take the same time. A new booking is saved as `PENDING` and **holds the slot** until staff decide (Section 4).

```mermaid
flowchart TD
    S([START: patient clicks Book]) --> G{"Logged in as patient?"}
    G -->|No| GL["Redirect to /login"]
    GL --> X0([END: not signed in])
    G -->|Yes| D["Select a doctor /book/:doctorId"]
    D --> F["GET /api/doctors/:id/availability"]
    F --> FQ{"Request succeeded?"}
    FQ -->|No| FE["Show error with Retry button"]
    FE --> F
    FQ -->|Yes| SL{"Doctor has free slots?"}
    SL -->|No| NS["Show message: no available slots"]
    NS --> X1([END: back to doctors list])
    SL -->|Yes| P[/"Pick date and time + reason for visit"/]
    P --> AV{"Slot still free in the UI?"}
    AV -->|No| TK["Show 'slot taken' message, refresh slots"]
    TK --> P
    AV -->|Yes| RV["Review booking details"]
    RV --> CF{"Confirm booking?"}
    CF -->|No| DS{"Discard this booking?"}
    DS -->|Yes| X2([END: booking cancelled, nothing saved])
    DS -->|No| P
    CF -->|Yes| SB["POST /api/appointments"]
    SB --> SV{"Slot still free on the server?"}
    SV -->|No| CO["409 Conflict: show 'slot taken'"]
    CO --> P
    SV -->|Yes| SD[("Appointment saved, status: PENDING, slot held")]
    SD --> OK{"Request succeeded?"}
    OK -->|No| SE["Show error with Retry button"]
    SE --> SB
    OK -->|Yes| NA["Notify admin of new request"]
    NA --> CM["Show confirmation + appears in My Appointments"]
    CM --> X3([END: awaiting admin approval])

    classDef term fill:#0b4aa8,stroke:#0b4aa8,color:#fff;
    classDef dec fill:#fff3cd,stroke:#b58900,color:#000;
    classDef db fill:#0b4aa8,stroke:#0b4aa8,color:#fff;
    class S,X0,X1,X2,X3 term;
    class G,FQ,SL,AV,CF,DS,SV,OK dec;
    class SD db;
```

---

## 4. Admin / Staff Flow

Staff manage doctors, set availability, and approve or reject bookings. Approve/reject updates the appointment, releases the slot on rejection, and notifies the patient. The flow ends on logout.

```mermaid
flowchart TD
    S([START: admin / staff logs in]) --> DB0["Admin dashboard /admin - shows pending request count"]

    DB0 --> T1{"Manage doctors?"}
    T1 -->|Yes| MD["Manage doctors /admin/doctors"]
    MD --> DD{"Delete a doctor?"}
    DD -->|Yes| UP{"Doctor has upcoming PENDING or APPROVED appointments?"}
    UP -->|Yes| UB["Block delete, show warning"]
    UB --> DB0
    UP -->|No| DC{"Confirm delete?"}
    DC -->|No| DB0
    DC -->|Yes| DX["DELETE /api/doctors/:id"]
    DX --> UPD
    DD -->|No| DF[/"Add or edit doctor form"/]
    DF --> DV{"Fields valid?"}
    DV -->|No| DE["Show field errors"]
    DE --> DF
    DV -->|Yes| DS["POST or PUT /api/doctors"]
    DS --> UPD

    T1 -->|No| T2{"Manage availability?"}
    T2 -->|Yes| MA["Manage availability /admin/schedule"]
    MA --> AF[/"Set or update date-time slots"/]
    AF --> AO{"Overlaps an existing slot?"}
    AO -->|Yes| AE["Show error: overlapping slot"]
    AE --> AF
    AO -->|No| AS["POST or PUT /api/doctors/:id/availability"]
    AS --> UPD

    T2 -->|No| T3{"Review appointment requests?"}
    T3 -->|Yes| RQ["Appointment requests /admin/requests - PENDING list"]
    RQ --> AN{"Any pending requests?"}
    AN -->|No| NR["Show: no pending requests"]
    NR --> DB0
    AN -->|Yes| OP["Open a request"]
    OP --> AP{"Approve?"}
    AP -->|Yes| OKS["PATCH status = APPROVED"]
    AP -->|No| RS[/"Enter rejection reason (required)"/]
    RS --> RK["PATCH status = REJECTED + reason, release slot"]
    OKS --> NP["Notify patient of the result"]
    RK --> NP
    NP --> UPD
    T3 -->|No| T4{"Log out?"}
    T4 -->|No| DB0
    T4 -->|Yes| LO["Clear Zustand state + token"]
    LO --> LR["Redirect to /login"]
    LR --> E([END])

    UPD[("Database updated")] --> DN["Show success message"]
    DN --> DB0

    classDef term fill:#0b4aa8,stroke:#0b4aa8,color:#fff;
    classDef dec fill:#fff3cd,stroke:#b58900,color:#000;
    classDef db fill:#0b4aa8,stroke:#0b4aa8,color:#fff;
    class S,E term;
    class T1,T2,T3,T4,DD,UP,DC,DV,AO,AN,AP dec;
    class UPD db;
```

---

## 5. Navigation Flow (React Router DOM)

React Router checks the Zustand auth state on **every** route change. Patients and admins have separate protected route sets, so a patient can never open an admin page by typing the URL.

```mermaid
flowchart TD
    S([START: route requested]) --> LG{"Logged in? - reads Zustand auth state"}

    LG -->|No| PU{"Route is /login or /register?"}
    PU -->|Yes| SP["Show public page"]
    PU -->|No| RL["Redirect to /login"]
    SP --> E1([END: page rendered])
    RL --> E1

    LG -->|Yes| AU{"Route is /login or /register?"}
    AU -->|Yes| RH["Redirect to role home: /admin or /home"]
    RH --> E2([END: page rendered])
    AU -->|No| EX{"Route exists?"}
    EX -->|No| NF["Show 404 page with link to role home"]
    NF --> E2
    EX -->|Yes| RA{"Role is admin / staff?"}

    RA -->|Yes| AR{"Route starts with /admin?"}
    AR -->|Yes| SA["Show admin page"]
    AR -->|No| RA2["Redirect to /admin"]
    SA --> E2
    RA2 --> E2

    RA -->|No| PR{"Route starts with /admin?"}
    PR -->|Yes| RP2["Redirect to /home"]
    PR -->|No| SPT["Show patient page"]
    RP2 --> E2
    SPT --> E2

    classDef term fill:#0b4aa8,stroke:#0b4aa8,color:#fff;
    classDef dec fill:#fff3cd,stroke:#b58900,color:#000;
    class S,E1,E2 term;
    class LG,PU,AU,EX,RA,AR,PR dec;
```

### Route table

| Access | Route | Page |
|---|---|---|
| Public | `/login` | Login |
| Public | `/register` | Create account |
| Patient | `/home` | Homepage (features + services) |
| Patient | `/doctors` | Doctors list |
| Patient | `/doctors/:id` | Doctor profile + availability |
| Patient | `/book/:doctorId` | Book appointment |
| Patient | `/appointments` | My appointments |
| Patient | `/profile` | My profile |
| Admin / Staff | `/admin` | Dashboard |
| Admin / Staff | `/admin/doctors` | Manage doctors |
| Admin / Staff | `/admin/schedule` | Manage availability |
| Admin / Staff | `/admin/requests` | Appointment requests |
| Any | `*` | 404 Not Found |

> Frontend route guards are only for UX. **The backend must also check the token and role on every endpoint**, because anyone can call the API directly.

---

## 6. Data / API Flow

Every click or form uses the same loop. Success updates Zustand and the UI. Failures are handled in one place (Axios interceptor).

```mermaid
flowchart TD
    S([START: user interacts with the UI]) --> HK["Component state + side effects: useState / useEffect, set loading = true"]
    HK --> AX["Axios request over HTTPS - GET / POST / PUT / PATCH / DELETE, interceptor adds token"]
    AX --> TK{"Token valid?"}
    TK -->|No| U401["401 Unauthorized"]
    U401 --> CL["Clear Zustand state + token"]
    CL --> LR["Redirect to /login"]
    LR --> E1([END: session ended])
    TK -->|Yes| IV{"Input valid?"}
    IV -->|No| U400["400 / 422 with error details"]
    U400 --> ER["Show error message in UI"]
    IV -->|Yes| BE["Backend REST endpoint"]
    BE --> DBQ[("Database read / write")]
    DBQ --> DK{"Database operation succeeded?"}
    DK -->|No| U500["500 Server error"]
    U500 --> ER
    DK -->|Yes| JS["JSON response"]
    JS --> ZS["Save result in Zustand store"]
    ZS --> RR["UI re-renders with new data, loading = false"]
    RR --> E2([END: ready for next interaction])
    ER --> E3([END: user can retry])

    classDef term fill:#0b4aa8,stroke:#0b4aa8,color:#fff;
    classDef dec fill:#fff3cd,stroke:#b58900,color:#000;
    classDef db fill:#0b4aa8,stroke:#0b4aa8,color:#fff;
    class S,E1,E2,E3 term;
    class TK,IV,DK dec;
    class DBQ db;
```

---

## 7. Appointment Status Lifecycle (new)

The original chart only showed PENDING, APPROVED and REJECTED. This adds the missing terminal states.

```mermaid
stateDiagram-v2
    [*] --> PENDING: patient books
    PENDING --> APPROVED: staff approves
    PENDING --> REJECTED: staff rejects (reason required)
    PENDING --> CANCELLED: patient cancels
    APPROVED --> CANCELLED: patient or staff cancels
    APPROVED --> COMPLETED: appointment date has passed
    REJECTED --> [*]
    CANCELLED --> [*]
    COMPLETED --> [*]
```

Slot rules: `PENDING` and `APPROVED` **hold** the slot. `REJECTED` and `CANCELLED` **release** it.

---

## 8. Data Model (new)

```mermaid
erDiagram
    USER ||--o{ APPOINTMENT : books
    DOCTOR ||--o{ AVAILABILITY_SLOT : has
    DOCTOR ||--o{ APPOINTMENT : receives
    AVAILABILITY_SLOT ||--o| APPOINTMENT : "held by"

    USER {
        int id PK
        string name
        string email UK
        string passwordHash
        string role "patient | admin | staff"
        string phone
    }
    DOCTOR {
        int id PK
        string name
        string specialty
        string bio
    }
    AVAILABILITY_SLOT {
        int id PK
        int doctorId FK
        datetime startsAt
        datetime endsAt
    }
    APPOINTMENT {
        int id PK
        int userId FK
        int doctorId FK
        int slotId FK
        string reason
        string status "PENDING | APPROVED | REJECTED | CANCELLED | COMPLETED"
        string rejectionReason
        datetime createdAt
    }
```

---

## 9. API Endpoints (summary)

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create patient account |
| POST | `/api/auth/login` | Public | Log in, returns user + token |
| GET | `/api/users/me` | Any | Current user |
| PUT | `/api/users/me` | Any | Update own profile |
| GET | `/api/doctors` | Patient | List doctors |
| GET | `/api/doctors/:id` | Patient | Doctor profile |
| GET | `/api/doctors/:id/availability` | Patient | Free slots |
| POST | `/api/appointments` | Patient | Book (status PENDING) |
| GET | `/api/appointments/mine` | Patient | My appointments |
| PATCH | `/api/appointments/:id/cancel` | Patient / Admin | Cancel |
| GET | `/api/admin/appointments?status=PENDING` | Admin | Pending requests |
| PATCH | `/api/admin/appointments/:id/approve` | Admin | Approve |
| PATCH | `/api/admin/appointments/:id/reject` | Admin | Reject (body: reason) |
| POST / PUT / DELETE | `/api/doctors` and `/api/doctors/:id` | Admin | Manage doctors |
| POST / PUT | `/api/doctors/:id/availability` | Admin | Manage slots |

### Server-side enforcement (Supabase)

These rules live in `supabase/schema.sql`, not just the UI:

- RLS policies: patients can only `UPDATE` their own appointment to `CANCELLED` from `PENDING`/`APPROVED`; staff have a separate update policy. A trigger blocks non-staff profile role changes.
- Unique partial index on `appointments(slot_id)` for `PENDING`/`APPROVED` — a taken slot fails with `23505`, which the store maps to `409` so the UI shows "slot taken".
- Exclusion constraint `availability_slots_no_overlap` (needs `btree_gist`) rejects overlapping slots per doctor (`23P01`).
- `prevent_doctor_delete_with_upcoming` trigger blocks deleting a doctor with upcoming `PENDING`/`APPROVED` visits; deleting a doctor with only past visits keeps appointment history (FKs are `ON DELETE SET NULL`).
- `appointments_rejection_reason_check` requires a non-empty reason when `status = 'REJECTED'`.
- `mark_completed_appointments()` (RPC, called on appointment fetches) moves `APPROVED` visits whose date passed to `COMPLETED`.

## 10. Zustand Stores (suggested)

| Store | Holds |
|---|---|
| `useAuthStore` | `user`, `token`, `login()`, `logout()` (persisted) |
| `useDoctorStore` | `doctors`, `selectedDoctor`, `availability` |
| `useAppointmentStore` | `myAppointments`, `pendingRequests` |

## 11. Suggested folder structure

```
src/
  api/          axios instance + interceptors, per-resource API files
  store/        useAuthStore.js, useDoctorStore.js, useAppointmentStore.js
  routes/       ProtectedRoute.jsx, RoleRoute.jsx, router config
  pages/
    public/     Login.jsx, Register.jsx, NotFound.jsx
    patient/    Home.jsx, Doctors.jsx, DoctorProfile.jsx, Book.jsx, MyAppointments.jsx, Profile.jsx
    admin/      Dashboard.jsx, ManageDoctors.jsx, ManageSchedule.jsx, Requests.jsx
  components/   shared UI (Button, Modal, FormField, Toast, Loader)
  hooks/        reusable hooks
```

## 12. What changed from v1

- All decisions are Yes/No only (the 3-way "Choose an action" and "Choose a task" menus became chained Yes/No questions).
- Every flow has a real END, and menu flows end on **logout**.
- Added: Register path, locked-login handling, logout, 404 page, redirect of logged-in users away from `/login`, double slot check (UI + server), "no slots" case, retry on request failure, cancellation rules, doctor delete protection, overlapping-slot check, required rejection reason, notifications to admin and patient.
- Added: status lifecycle (CANCELLED, COMPLETED), data model, API table, Zustand stores, 401/422/500 error handling in the data flow.
