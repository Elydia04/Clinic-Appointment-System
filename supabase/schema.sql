-- Clinic Appointment System - Supabase schema
-- Run in the Supabase SQL Editor. Safe to re-run (idempotent).
--
-- Server-side rules enforced here (the UI checks mirror them for UX):
--   * patients can only cancel their own PENDING/APPROVED appointments
--   * only staff can change a profile role
--   * a doctor cannot be deleted while it has upcoming PENDING/APPROVED visits
--   * availability slots cannot overlap for the same doctor
--   * a REJECTED appointment must carry a reason
--   * one active (PENDING/APPROVED) appointment per slot
--   * APPROVED appointments whose end time passed become COMPLETED
--   * PENDING appointments whose start time passed become EXPIRED
--   * every signup is a patient; staff are promoted by hand (see bottom)
--   * patients can only book future slots (2h notice) for the slot's own doctor
--   * patients cannot change their profile email (it would not change login)
--
-- Promote a staff member (run in the SQL Editor):
--   update public.profiles set role = 'admin' where email = 'someone@example.com';

create extension if not exists pgcrypto;
-- Needed for the "no overlapping slots" exclusion constraint.
create extension if not exists btree_gist;

-- Profiles (linked to Supabase Auth users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null unique,
  phone text not null default '',
  role text not null check (role in ('patient', 'admin', 'staff')) default 'patient',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.doctors (
  id bigint generated always as identity primary key,
  name text not null,
  specialty text not null,
  bio text not null default '',
  avatar_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.availability_slots (
  id bigint generated always as identity primary key,
  doctor_id bigint references public.doctors(id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint availability_slots_time_check check (ends_at > starts_at)
);

create table if not exists public.appointments (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  doctor_id bigint references public.doctors(id) on delete set null,
  slot_id bigint not null references public.availability_slots(id) on delete restrict,
  reason text not null,
  status text not null check (status in ('PENDING','APPROVED','REJECTED','CANCELLED','COMPLETED')) default 'PENDING',
  rejection_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migration for databases created with the earlier schema: a deleted doctor
-- should not destroy appointment history, so references become nullable.
alter table public.availability_slots alter column doctor_id drop not null;
alter table public.availability_slots drop constraint if exists availability_slots_doctor_id_fkey;
alter table public.availability_slots add constraint availability_slots_doctor_id_fkey
  foreign key (doctor_id) references public.doctors(id) on delete set null;

alter table public.appointments alter column doctor_id drop not null;
alter table public.appointments drop constraint if exists appointments_doctor_id_fkey;
alter table public.appointments add constraint appointments_doctor_id_fkey
  foreign key (doctor_id) references public.doctors(id) on delete set null;

-- Allow the EXPIRED status (unanswered requests whose time has passed).
alter table public.appointments drop constraint if exists appointments_status_check;
alter table public.appointments add constraint appointments_status_check
  check (status in ('PENDING','APPROVED','REJECTED','CANCELLED','COMPLETED','EXPIRED'));

-- One active booking per slot (PENDING/APPROVED holds slot)
create unique index if not exists appointments_active_slot_uidx
  on public.appointments(slot_id)
  where status in ('PENDING', 'APPROVED');

-- Rejection always needs a reason (NOT VALID skips legacy rows if any).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'appointments_rejection_reason_check') then
    alter table public.appointments
      add constraint appointments_rejection_reason_check
      check (status <> 'REJECTED' or length(btrim(rejection_reason)) > 0) not valid;
  end if;
end $$;

-- A doctor's slots may never overlap (server-side backstop for the UI check).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'availability_slots_no_overlap') then
    begin
      alter table public.availability_slots
        add constraint availability_slots_no_overlap
        exclude using gist (doctor_id with =, tstzrange(starts_at, ends_at) with &&);
    exception when others then
      raise warning 'availability_slots_no_overlap not added (remove existing overlapping slots, then re-run): %', sqlerrm;
    end;
  end if;
end $$;

create index if not exists availability_slots_doctor_starts_idx on public.availability_slots(doctor_id, starts_at);
create index if not exists appointments_user_idx on public.appointments(user_id, created_at desc);
create index if not exists appointments_status_idx on public.appointments(status, created_at desc);

-- updated_at helper
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists doctors_set_updated_at on public.doctors;
create trigger doctors_set_updated_at before update on public.doctors
for each row execute function public.set_updated_at();

drop trigger if exists appointments_set_updated_at on public.appointments;
create trigger appointments_set_updated_at before update on public.appointments
for each row execute function public.set_updated_at();

-- Create profile on signup. The role is ALWAYS 'patient': signup metadata is
-- written by the client, so trusting it would let anyone sign up as admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.email, ''),
    'patient'
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Role helper
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin', 'staff')
  );
$$;

-- Only staff may change a profile role (blocks self-escalation to admin) or
-- email (profiles.email mirrors the login email; editing it here would not
-- change how the user signs in). With no signed-in user (SQL Editor, server,
-- scheduled jobs) changes are allowed; that is how the first admin is made.
-- Anonymous web requests cannot reach this: RLS gives them no update policy.
create or replace function public.prevent_role_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_staff() then
    return new;
  end if;
  if new.role is distinct from old.role then
    raise exception 'Only clinic staff can change a role.' using errcode = '42501';
  end if;
  if new.email is distinct from old.email then
    raise exception 'Your email cannot be changed here.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_role_change on public.profiles;
create trigger profiles_prevent_role_change before update on public.profiles
for each row execute function public.prevent_role_change();

-- Block deleting a doctor that still has upcoming PENDING/APPROVED visits.
create or replace function public.prevent_doctor_delete_with_upcoming()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1
    from public.appointments a
    join public.availability_slots s on s.id = a.slot_id
    where a.doctor_id = old.id
      and a.status in ('PENDING', 'APPROVED')
      and s.starts_at >= now()
  ) then
    raise exception 'This doctor has upcoming pending or approved appointments.' using errcode = 'P0001';
  end if;
  return old;
end;
$$;

drop trigger if exists doctors_prevent_delete_with_upcoming on public.doctors;
create trigger doctors_prevent_delete_with_upcoming before delete on public.doctors
for each row execute function public.prevent_doctor_delete_with_upcoming();

-- Patient bookings: the slot must exist, start at least 2 hours from now, and
-- belong to the doctor being booked. (Keep in sync with MIN_BOOKING_NOTICE_MS
-- in src/lib/booking.js.) Errcode 22023 so the UI does not mistake it for a
-- "slot taken" conflict.
create or replace function public.validate_appointment_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  slot record;
begin
  -- Staff, and server-side contexts with no signed-in user (SQL Editor,
  -- seeding), are not limited. Anonymous web requests cannot insert (RLS).
  if auth.uid() is null or public.is_staff() then
    return new;
  end if;

  select doctor_id, starts_at into slot
  from public.availability_slots where id = new.slot_id;

  if not found then
    raise exception 'That time slot no longer exists.' using errcode = '22023';
  end if;
  if slot.doctor_id is distinct from new.doctor_id then
    raise exception 'That time slot belongs to a different doctor.' using errcode = '22023';
  end if;
  if slot.starts_at < now() + interval '2 hours' then
    raise exception 'Appointments must be booked at least 2 hours in advance.' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists appointments_validate_insert on public.appointments;
create trigger appointments_validate_insert before insert on public.appointments
for each row execute function public.validate_appointment_insert();

-- Patients may only change the status of their own appointment (the RLS
-- policy below limits it to -> CANCELLED). Without this, the same request
-- could also rewrite reason, slot, doctor, etc. Scheduled jobs run without a
-- signed-in user (auth.uid() is null) and are not affected.
create or replace function public.restrict_patient_appointment_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_staff() then
    return new;
  end if;
  if new.user_id is distinct from old.user_id
    or new.doctor_id is distinct from old.doctor_id
    or new.slot_id is distinct from old.slot_id
    or new.reason is distinct from old.reason
    or new.rejection_reason is distinct from old.rejection_reason
    or new.created_at is distinct from old.created_at then
    raise exception 'You can only cancel this appointment.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists appointments_restrict_patient_update on public.appointments;
create trigger appointments_restrict_patient_update before update on public.appointments
for each row execute function public.restrict_patient_appointment_update();

-- Which of a doctor's slots are held by an active booking. Patients cannot
-- read other patients' appointments (RLS), so they need this to see which
-- slots are taken. Returns slot ids only, no patient data.
-- Return type changed from an earlier draft; drop so re-runs never conflict.
drop function if exists public.get_held_slot_ids(bigint);
create function public.get_held_slot_ids(p_doctor_id bigint)
returns table (slot_id bigint) language sql stable security definer set search_path = public as $$
  select a.slot_id
  from public.appointments a
  join public.availability_slots s on s.id = a.slot_id
  where s.doctor_id = p_doctor_id
    and a.status in ('PENDING', 'APPROVED');
$$;

revoke execute on function public.get_held_slot_ids(bigint) from public, anon;
grant execute on function public.get_held_slot_ids(bigint) to authenticated;

-- Status housekeeping:
--   APPROVED -> COMPLETED once the visit has ended
--   PENDING  -> EXPIRED   once the visit start passed without a decision
-- Runs every 15 minutes via pg_cron (below). The UI mirrors these rules in
-- src/lib/appointmentStatus.js so it is never shown stale in between.
create or replace function public.mark_completed_appointments()
returns integer language plpgsql security definer set search_path = public as $$
declare
  completed integer;
  expired integer;
begin
  update public.appointments a
    set status = 'COMPLETED'
    from public.availability_slots s
  where a.slot_id = s.id
    and a.status = 'APPROVED'
    and s.ends_at < now();
  get diagnostics completed = row_count;

  update public.appointments a
    set status = 'EXPIRED'
    from public.availability_slots s
  where a.slot_id = s.id
    and a.status = 'PENDING'
    and s.starts_at < now();
  get diagnostics expired = row_count;

  return completed + expired;
end;
$$;

-- Only the scheduler runs this now; signed-in users no longer need it.
revoke execute on function public.mark_completed_appointments() from public, anon, authenticated;

-- Schedule it. pg_cron is available on every Supabase plan; if it cannot be
-- enabled here, enable it under Database > Extensions and re-run this file.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule(
    'clinic-appointment-status',
    '*/15 * * * *',
    'select public.mark_completed_appointments()'
  );
exception when others then
  raise warning 'pg_cron job not scheduled (enable pg_cron under Database > Extensions, then re-run): %', sqlerrm;
end $$;

-- RLS
alter table public.profiles enable row level security;
alter table public.doctors enable row level security;
alter table public.availability_slots enable row level security;
alter table public.appointments enable row level security;

-- profiles: read/update own row or staff. The trigger above blocks role changes.
drop policy if exists "profiles select own or staff" on public.profiles;
create policy "profiles select own or staff" on public.profiles
for select using (auth.uid() = id or public.is_staff());

drop policy if exists "profiles update own or staff" on public.profiles;
create policy "profiles update own or staff" on public.profiles
for update using (auth.uid() = id or public.is_staff()) with check (auth.uid() = id or public.is_staff());

-- doctors/slots: readable by signed-in users, writable by staff
drop policy if exists "doctors read authenticated" on public.doctors;
create policy "doctors read authenticated" on public.doctors for select to authenticated using (true);
drop policy if exists "doctors write staff" on public.doctors;
create policy "doctors write staff" on public.doctors for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "slots read authenticated" on public.availability_slots;
create policy "slots read authenticated" on public.availability_slots for select to authenticated using (true);
drop policy if exists "slots write staff" on public.availability_slots;
create policy "slots write staff" on public.availability_slots for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- appointments
drop policy if exists "appointments select own or staff" on public.appointments;
create policy "appointments select own or staff" on public.appointments
for select to authenticated using (user_id = auth.uid() or public.is_staff());

drop policy if exists "appointments insert own patient" on public.appointments;
create policy "appointments insert own patient" on public.appointments
for insert to authenticated
with check (user_id = auth.uid() and doctor_id is not null and status = 'PENDING');

-- Patients may only move their own PENDING/APPROVED booking to CANCELLED.
-- (A patients' UPDATE policy could otherwise approve their own booking.)
drop policy if exists "appointments update own or staff" on public.appointments;
drop policy if exists "appointments cancel own" on public.appointments;
create policy "appointments cancel own" on public.appointments
for update to authenticated
using (user_id = auth.uid() and status in ('PENDING', 'APPROVED'))
with check (user_id = auth.uid() and status = 'CANCELLED');

drop policy if exists "appointments update staff" on public.appointments;
create policy "appointments update staff" on public.appointments
for update to authenticated
using (public.is_staff()) with check (public.is_staff());
