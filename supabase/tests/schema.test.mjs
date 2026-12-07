// Database rule tests: runs supabase/schema.sql in PGlite (real Postgres,
// in-process) against a minimal stand-in for Supabase's auth schema and roles,
// then checks every server-side rule as anon / patient / staff / no-user.
//
//   npm run test:db
//
// Nothing here touches your real Supabase project.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'

const schemaPath = process.argv[2] ?? fileURLToPath(new URL('../schema.sql', import.meta.url))
// pgcrypto is not bundled with PGlite and nothing in the schema needs it
// (gen_random_uuid is built into Postgres 13+).
const schema = readFileSync(schemaPath, 'utf8').replace(/create extension if not exists pgcrypto;/, '')

const db = new PGlite({ extensions: { btree_gist } })

// --- Supabase stand-in: auth schema, auth.uid(), roles, default grants
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon; create role authenticated;
  grant usage on schema public, auth to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
`)

let pass = 0
let fail = 0
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  PASS', name) } else { fail++; console.log('  FAIL', name, extra) }
}
async function expectError(name, sql, re) {
  try { await db.exec(sql); ok(name, false, '(no error raised)') } catch (e) { ok(name, re.test(e.message) || re.test(e.code ?? ''), `got: ${e.code} ${e.message}`) }
}
async function expectOk(name, sql, check = () => true) {
  try {
    const res = await db.exec(sql)
    const rows = res.at(-1)?.rows ?? []
    ok(name, check(rows), JSON.stringify(rows))
    return rows
  } catch (e) { ok(name, false, e.message); return [] }
}
const asUser = (id) => `reset role; select set_config('request.jwt.claim.sub', '${id}', false); set role authenticated;`
const asServer = `reset role; select set_config('request.jwt.claim.sub', '', false);`
const asAnon = `reset role; select set_config('request.jwt.claim.sub', '', false); set role anon;`

const P1 = '11111111-1111-1111-1111-111111111111'
const P2 = '22222222-2222-2222-2222-222222222222'
const S1 = '33333333-3333-3333-3333-333333333333'

console.log('schema')
try { await db.exec(schema); ok('schema applies', true) } catch (e) { ok('schema applies', false, e.message); process.exit(1) }
await expectOk('schema re-applies (idempotent)', schema)

console.log('accounts and roles')
await db.exec(`
  insert into auth.users values ('${P1}', 'p1@x.com', '{"name":"P1","role":"admin"}');
  insert into auth.users values ('${P2}', 'p2@x.com', '{"name":"P2"}');
  insert into auth.users values ('${S1}', 's1@x.com', '{"name":"S1"}');
`)
await expectOk('SQL Editor (no user) can promote staff', `${asServer} update public.profiles set role = 'admin' where id = '${S1}' returning role;`, (r) => r[0]?.role === 'admin')
await expectOk('signup with role=admin metadata becomes patient', `${asServer} select role from public.profiles where id = '${P1}';`, (r) => r[0]?.role === 'patient')
await expectError('patient cannot change own role', `${asUser(P1)} update public.profiles set role='admin' where id='${P1}';`, /Only clinic staff/)
await expectError('patient cannot change own email', `${asUser(P1)} update public.profiles set email='new@x.com' where id='${P1}';`, /cannot be changed/)
await expectOk('patient can change name/phone', `${asUser(P1)} update public.profiles set name='New Name', phone='123' where id='${P1}' returning id;`, (r) => r.length === 1)

// Fixture: 2 doctors; slots past / too soon / future / other doctor / ended / in progress / future 2
await db.exec(`${asServer}
  insert into public.doctors (name, specialty) values ('Dr A', 'Cardiology'), ('Dr B', 'Dentistry');
  insert into public.availability_slots (doctor_id, starts_at, ends_at) values
    (1, now() - interval '3 hours',    now() - interval '2 hours'),            -- 1 past
    (1, now() + interval '1 hour',     now() + interval '90 minutes'),         -- 2 too soon
    (1, now() + interval '1 day',      now() + interval '1 day 30 minutes'),   -- 3 future
    (2, now() + interval '2 days',     now() + interval '2 days 30 minutes'),  -- 4 future, doctor B
    (1, now() - interval '1 day',      now() - interval '23 hours'),           -- 5 ended
    (1, now() - interval '10 minutes', now() + interval '20 minutes'),         -- 6 in progress
    (1, now() + interval '3 days',     now() + interval '3 days 30 minutes'),  -- 7 future
    (1, now() + interval '4 days',     now() + interval '4 days 30 minutes');  -- 8 future
`)
const book = (user, slot, doc) => `${asUser(user)} insert into public.appointments (user_id, doctor_id, slot_id, reason) values ('${user}', ${doc}, ${slot}, 'checkup') returning id;`
const apptOn = (slot, user) => `(select id from public.appointments where slot_id = ${slot} and user_id = '${user}' and status in ('PENDING','APPROVED') limit 1)`

console.log('booking rules')
await expectError('cannot book a past slot', book(P1, 1, 1), /2 hours in advance/)
await expectError('cannot book a slot < 2h away', book(P1, 2, 1), /2 hours in advance/)
await expectError('cannot pair a slot with another doctor', book(P1, 4, 1), /different doctor/)
await expectError('cannot self-insert as APPROVED', `${asUser(P1)} insert into public.appointments (user_id, doctor_id, slot_id, reason, status) values ('${P1}', 1, 3, 'x', 'APPROVED');`, /row-level security/)
await expectError('cannot book for someone else', `${asUser(P1)} insert into public.appointments (user_id, doctor_id, slot_id, reason) values ('${P2}', 1, 3, 'x');`, /row-level security/)
await expectError('anon cannot book', `${asAnon} insert into public.appointments (user_id, doctor_id, slot_id, reason) values ('${P1}', 1, 3, 'x');`, /row-level security|permission denied/)
await expectOk('can book a valid future slot', book(P1, 3, 1), (r) => r.length === 1)
await expectError('second patient cannot double-book', book(P2, 3, 1), /appointments_active_slot_uidx|23505/)

console.log('slot visibility')
await expectOk('patient 2 cannot read patient 1 appointment (RLS)', `${asUser(P2)} select count(*)::int n from public.appointments;`, (r) => r[0].n === 0)
await expectOk('get_held_slot_ids shows slot 3 held to patient 2', `${asUser(P2)} select * from public.get_held_slot_ids(1);`, (r) => r.length === 1 && Number(r[0].slot_id) === 3 && Object.keys(r[0]).join() === 'slot_id')
await expectError('anon cannot call get_held_slot_ids', `${asAnon} select * from public.get_held_slot_ids(1);`, /permission denied/)

console.log('patient updates')
await expectError('patient cannot change reason while cancelling', `${asUser(P1)} update public.appointments set status='CANCELLED', reason='hacked' where id = ${apptOn(3, P1)};`, /only cancel/)
await expectError('patient cannot approve own booking', `${asUser(P1)} update public.appointments set status='APPROVED' where id = ${apptOn(3, P1)};`, /row-level security/)
await expectError('patient cannot move booking by direct update', `${asUser(P1)} update public.appointments set slot_id = 7, status='CANCELLED' where id = ${apptOn(3, P1)};`, /only cancel/)

console.log('rescheduling')
await expectError('cannot reschedule into a slot < 2h away', `${asUser(P1)} select public.reschedule_appointment(${apptOn(3, P1)}, 2);`, /2 hours in advance/)
await expectError('cannot reschedule to another doctor', `${asUser(P1)} select public.reschedule_appointment(${apptOn(3, P1)}, 4);`, /different doctor/)
await expectError("cannot reschedule someone else's booking", `${asUser(P2)} select public.reschedule_appointment((select id from public.appointments where slot_id = 3 limit 1), 7);`, /not found/)
await expectOk('failed reschedule leaves the original booking active', `${asServer} select status from public.appointments where slot_id = 3 and user_id = '${P1}';`, (r) => r.length === 1 && r[0].status === 'PENDING')
await expectOk('patient can reschedule to a free slot', `${asUser(P1)} select public.reschedule_appointment(${apptOn(3, P1)}, 7) as id;`, (r) => r[0]?.id != null)
await expectOk('old booking cancelled, new one PENDING and linked', `${asServer} select slot_id, status, rescheduled_from from public.appointments where user_id = '${P1}' order by id;`,
  (r) => r.length === 2 && r[0].status === 'CANCELLED' && r[1].status === 'PENDING' && Number(r[1].slot_id) === 7 && Number(r[1].rescheduled_from) > 0)
await expectOk('freed slot can be booked by someone else', book(P2, 3, 1), (r) => r.length === 1)
await expectError('cannot reschedule into a held slot', `${asUser(P1)} select public.reschedule_appointment(${apptOn(7, P1)}, 3);`, /appointments_active_slot_uidx|23505/)

console.log('staff actions and notifications')
await expectError('staff cannot reject without a reason', `${asUser(S1)} update public.appointments set status='REJECTED' where id = ${apptOn(3, P2)};`, /rejection_reason_check|23514/)
await expectOk('staff can approve', `${asUser(S1)} update public.appointments set status='APPROVED' where id = ${apptOn(7, P1)} returning id;`, (r) => r.length === 1)
await expectOk('staff can reject with a reason', `${asUser(S1)} update public.appointments set status='REJECTED', rejection_reason='full' where id = ${apptOn(3, P2)} returning id;`, (r) => r.length === 1)
await expectOk('patient 1 got an APPROVED notification', `${asUser(P1)} select kind from public.notifications;`, (r) => r.length === 1 && r[0].kind === 'APPROVED')
await expectOk('patient 2 sees only their own REJECTED notification', `${asUser(P2)} select kind from public.notifications;`, (r) => r.length === 1 && r[0].kind === 'REJECTED')
await expectOk('cancelling does not notify', `${asUser(P1)} update public.appointments set status='CANCELLED' where id = ${apptOn(7, P1)} returning id; select count(*)::int n from public.notifications;`, (r) => r[0].n === 1)
await expectError('patient cannot insert notifications', `${asUser(P1)} insert into public.notifications (user_id, kind) values ('${P1}', 'APPROVED');`, /row-level security/)
await expectOk('patient can mark notifications read', `${asUser(P1)} select public.mark_notifications_read(); select count(*)::int n from public.notifications where read_at is null;`, (r) => r[0].n === 0)
await expectOk("marking read does not touch others' notifications", `${asUser(P2)} select count(*)::int n from public.notifications where read_at is null;`, (r) => r[0].n === 1)

console.log('staff notes')
await expectOk('staff can write a note', `${asUser(S1)} insert into public.appointment_notes (appointment_id, body) values ((select id from public.appointments where slot_id = 3 and user_id = '${P2}' limit 1), 'call patient') returning updated_by;`, (r) => r[0]?.updated_by === S1)
await expectOk('staff can update a note (upsert)', `${asUser(S1)} insert into public.appointment_notes (appointment_id, body) values ((select id from public.appointments where slot_id = 3 and user_id = '${P2}' limit 1), 'called') on conflict (appointment_id) do update set body = excluded.body returning body;`, (r) => r[0]?.body === 'called')
await expectOk('patient cannot read staff notes', `${asUser(P2)} select count(*)::int n from public.appointment_notes;`, (r) => r[0].n === 0)
await expectError('patient cannot write staff notes', `${asUser(P2)} insert into public.appointment_notes (appointment_id, body) values (1, 'x');`, /row-level security/)

console.log('admin counts')
await expectOk('staff get per-status counts', `${asUser(S1)} select status, total::int from public.appointment_status_counts() order by status;`, (r) => r.length >= 2)
await expectOk('patients get no counts', `${asUser(P1)} select count(*)::int n from public.appointment_status_counts();`, (r) => r[0].n === 0)

console.log('housekeeping job')
await db.exec(`${asServer}
  insert into public.appointments (user_id, doctor_id, slot_id, reason, status) values
    ('${P1}', 1, 5, 'ended approved', 'APPROVED'),
    ('${P2}', 1, 1, 'past pending', 'PENDING'),
    ('${P2}', 1, 6, 'in progress approved', 'APPROVED');
`)
await expectError('patient cannot run housekeeping directly', `${asUser(P1)} select public.mark_completed_appointments();`, /permission denied/)
await expectOk('job reports 2 rows changed', `${asServer} select public.mark_completed_appointments() n;`, (r) => r[0].n === 2)
await expectOk('ended APPROVED -> COMPLETED, past PENDING -> EXPIRED, in-progress unchanged',
  `${asServer} select reason, status from public.appointments where reason in ('ended approved','past pending','in progress approved') order by reason;`,
  (r) => r[0].status === 'COMPLETED' && r[1].status === 'APPROVED' && r[2].status === 'EXPIRED')
await expectOk('expiry notified the patient', `${asUser(P2)} select count(*)::int n from public.notifications where kind = 'EXPIRED';`, (r) => r[0].n === 1)

console.log('existing rules')
await expectError('overlapping slot rejected', `${asUser(S1)} insert into public.availability_slots (doctor_id, starts_at, ends_at) values (1, now() + interval '1 day 10 minutes', now() + interval '1 day 50 minutes');`, /availability_slots_no_overlap|23P01/)
await expectOk('bulk slot insert works (recurring slots)', `${asUser(S1)} insert into public.availability_slots (doctor_id, starts_at, ends_at) values
  (2, now() + interval '10 days', now() + interval '10 days 30 minutes'),
  (2, now() + interval '10 days 30 minutes', now() + interval '10 days 60 minutes') returning id;`, (r) => r.length === 2)
await expectError('patients cannot create slots', `${asUser(P1)} insert into public.availability_slots (doctor_id, starts_at, ends_at) values (2, now() + interval '20 days', now() + interval '20 days 30 minutes');`, /row-level security/)
await expectError('slot with history cannot be deleted', `${asUser(S1)} delete from public.availability_slots where id = 5;`, /violates foreign key|23503/)
await db.exec(book(P1, 8, 1))
await expectError('doctor with an upcoming booking cannot be deleted', `${asUser(S1)} delete from public.doctors where id = 1;`, /upcoming pending or approved/)

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
