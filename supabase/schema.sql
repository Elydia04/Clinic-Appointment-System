-- Clinic Appointment System - Supabase schema (draft)
-- Run in Supabase SQL Editor. Review before applying.

create extension if not exists pgcrypto;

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
  doctor_id bigint not null references public.doctors(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint availability_slots_time_check check (ends_at > starts_at)
);

create table if not exists public.appointments (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  doctor_id bigint not null references public.doctors(id) on delete restrict,
  slot_id bigint not null references public.availability_slots(id) on delete restrict,
  reason text not null,
  status text not null check (status in ('PENDING','APPROVED','REJECTED','CANCELLED','COMPLETED')) default 'PENDING',
  rejection_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One active booking per slot (PENDING/APPROVED holds slot)
create unique index if not exists appointments_active_slot_uidx
  on public.appointments(slot_id)
  where status in ('PENDING', 'APPROVED');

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

-- Create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.email, ''),
    case when coalesce(new.raw_user_meta_data ->> 'role', 'patient') in ('patient','admin','staff')
      then coalesce(new.raw_user_meta_data ->> 'role', 'patient')
      else 'patient'
    end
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

-- RLS
alter table public.profiles enable row level security;
alter table public.doctors enable row level security;
alter table public.availability_slots enable row level security;
alter table public.appointments enable row level security;

-- profiles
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
for insert to authenticated with check (user_id = auth.uid() and status = 'PENDING');

drop policy if exists "appointments update own or staff" on public.appointments;
create policy "appointments update own or staff" on public.appointments
for update to authenticated using (user_id = auth.uid() or public.is_staff()) with check (user_id = auth.uid() or public.is_staff());

-- NOTE: for strict server-side rules (rejection reason required, no past cancel,
-- doctor delete guard, slot overlap, status transitions), add RPC/functions or
-- enforce via Edge Functions/backend. RLS above is a baseline.
