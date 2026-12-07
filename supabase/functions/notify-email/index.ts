// Emails a patient when one of their notifications is created (booking
// approved / declined / expired). Triggered by a Supabase Database Webhook on
// INSERT into public.notifications. See README "Email notifications" for setup.
//
// Secrets (supabase secrets set ...):
//   RESEND_API_KEY   API key from https://resend.com
//   EMAIL_FROM       e.g. "Clinic <appointments@yourdomain.com>" (verified in Resend)
//   WEBHOOK_SECRET   any long random string; also set as the webhook's
//                    "x-webhook-secret" header
//   CLINIC_TIMEZONE  optional IANA zone for times in emails, e.g. "Asia/Manila"
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const env = (name: string) => Deno.env.get(name) ?? ''

const SUBJECTS: Record<string, string> = {
  APPROVED: 'Your appointment is confirmed',
  REJECTED: 'Your appointment request was declined',
  EXPIRED: 'Your appointment request expired',
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  if (!env('WEBHOOK_SECRET') || req.headers.get('x-webhook-secret') !== env('WEBHOOK_SECRET')) {
    return new Response('Unauthorized', { status: 401 })
  }

  const payload = await req.json()
  const n = payload?.record
  if (payload?.type !== 'INSERT' || !n?.appointment_id || !SUBJECTS[n.kind]) {
    return new Response('Ignored', { status: 200 })
  }

  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
  const { data: appt, error } = await db
    .from('appointments')
    .select('rejection_reason, profiles(name, email), doctors(name), availability_slots(starts_at)')
    .eq('id', n.appointment_id)
    .single()
  if (error || !appt?.profiles?.email) {
    console.error('notify-email: lookup failed', error)
    return new Response('Lookup failed', { status: 500 })
  }

  const when = appt.availability_slots?.starts_at
    ? new Date(appt.availability_slots.starts_at).toLocaleString('en-US', {
        timeZone: env('CLINIC_TIMEZONE') || 'UTC',
        weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
      })
    : 'your requested time'
  const doctor = appt.doctors?.name ?? 'your doctor'
  const name = appt.profiles.name || 'there'

  const lines: Record<string, string> = {
    APPROVED: `Your visit with ${doctor} on ${when} is confirmed.`,
    REJECTED: `Your request with ${doctor} on ${when} was declined.${appt.rejection_reason ? ` Reason: ${appt.rejection_reason}` : ''} You're welcome to book another time.`,
    EXPIRED: `Your request with ${doctor} on ${when} wasn't reviewed before the visit time. Please book another slot.`,
  }
  const text = `Hi ${name},\n\n${lines[n.kind]}\n\nYou can see all your appointments in the patient portal.`

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env('EMAIL_FROM'),
      to: appt.profiles.email,
      subject: SUBJECTS[n.kind],
      text,
      html: `<p>${escapeHtml(text).replace(/\n/g, '<br>')}</p>`,
    }),
  })
  if (!res.ok) {
    console.error('notify-email: send failed', res.status, await res.text())
    return new Response('Send failed', { status: 502 })
  }
  return new Response('Sent', { status: 200 })
})
