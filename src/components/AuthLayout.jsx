import {
  CalendarCheck,
  Heartbeat,
  ShieldCheck,
  Sparkle,
} from '@phosphor-icons/react'

const highlights = [
  {
    icon: CalendarCheck,
    title: 'Book in minutes',
    description: 'Find a doctor, choose an available time, and confirm your visit.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure by design',
    description: 'Separate patient and staff access with protected routes.',
  },
]

export default function AuthLayout({
  eyebrow,
  title,
  description,
  children,
  footer,
}) {
  return (
    <div className="min-h-screen bg-[#f6fbfb] lg:grid lg:grid-cols-[1.15fr_0.85fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-clinic-900 text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 bg-[linear-gradient(145deg,#0f766e_0%,#115e59_45%,#134e4a_100%)]" />

        {/* Drifting background orbs */}
        <div className="animate-orb-drift absolute -right-24 top-0 h-96 w-96 rounded-full bg-clinic-300/20 blur-3xl" />
        <div className="animate-orb-drift absolute -bottom-24 -left-16 h-[28rem] w-[28rem] rounded-full bg-cyan-200/15 blur-3xl" style={{ animationDelay: '-4s' }} />
        <div className="animate-orb-drift absolute left-1/2 top-1/3 h-64 w-64 rounded-full bg-teal-400/10 blur-3xl" style={{ animationDelay: '-8s' }} />

        {/* Dot grid */}
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, white 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />

        {/* Floating decorative shapes */}
        <div className="animate-float-slow absolute right-10 top-24 h-20 w-20 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm" />
        <div className="animate-float-medium absolute right-24 top-40 h-10 w-10 rounded-full border border-clinic-300/20 bg-clinic-300/10" style={{ animationDelay: '-1.5s' }} />
        <div className="animate-float-fast absolute bottom-32 right-16 h-14 w-14 rounded-xl border border-white/10 bg-white/5" style={{ animationDelay: '-0.8s' }} />
        <div className="animate-float-slow absolute bottom-48 right-36 h-6 w-6 rounded-full bg-clinic-300/30" style={{ animationDelay: '-3s' }} />

        <div className="relative z-10 flex flex-1 flex-col px-10 py-10 xl:px-14 xl:py-12">
          {/* Logo with pulse ring */}
          <div className="animate-fade-up flex items-center gap-3">
            <div className="relative flex h-11 w-11 items-center justify-center">
              <span className="animate-pulse-ring absolute inset-0 rounded-2xl bg-white/20" />
              <span className="animate-pulse-ring absolute inset-0 rounded-2xl bg-white/10" style={{ animationDelay: '0.8s' }} />
              <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-sm font-bold ring-1 ring-white/20 backdrop-blur-md">
                CA
              </div>
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Clinic Appointment System</p>
              <p className="text-xs text-clinic-100">Patient & staff portal</p>
            </div>
          </div>

          <div className="my-auto max-w-xl py-12">
            <p className="animate-fade-up stagger-1 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-clinic-50 backdrop-blur-md">
              <Sparkle size={14} weight="fill" className="text-clinic-200" />
              Care scheduling, simplified
            </p>

            <h2 className="animate-fade-up stagger-2 mt-6 text-4xl font-semibold leading-[1.1] tracking-tight xl:text-[52px]">
              A calmer way to manage every clinic visit.
            </h2>
            <p className="animate-fade-up stagger-3 mt-5 max-w-lg text-base leading-7 text-clinic-100">
              From finding the right doctor to keeping schedules on track, everything your clinic needs lives in one clean workspace.
            </p>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {highlights.map(({ icon: Icon, title, description }, i) => (
                <div
                  key={title}
                  className={`animate-fade-up animate-float-slow rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-md transition hover:scale-[1.02] hover:border-white/20 hover:bg-white/15`}
                  style={{ animationDelay: `${(i + 4) * 80}ms`, '--float-delay': `${i * 1.5}s` }}
                >
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-clinic-100">
                    <Icon size={20} weight="duotone" />
                  </div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-1 text-sm leading-6 text-clinic-100">{description}</p>
                </div>
              ))}
            </div>

            {/* Animated stats strip */}
            <div className="animate-fade-up stagger-6 mt-8 flex gap-6">
              {[
                { value: '2min', label: 'avg booking time' },
                { value: '3', label: 'roles supported' },
                { value: '100%', label: 'browser-based' },
              ].map(({ value, label }, i) => (
                <div key={label} className="animate-float-fast" style={{ animationDelay: `${i * 0.6}s` }}>
                  <p className="text-2xl font-bold text-white">{value}</p>
                  <p className="text-xs text-clinic-200">{label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="animate-fade-up stagger-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur-md">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-clinic-100">
              <Heartbeat size={20} weight="duotone" className="animate-float-fast" />
            </div>
            <div>
              <p className="text-sm font-medium text-white">Built for patients and staff</p>
              <p className="text-xs text-clinic-100">Personal project mode. Connect Supabase when you are ready.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="relative flex min-h-screen items-center justify-center px-4 py-10 sm:px-6 lg:px-10 xl:px-16">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(20,184,166,0.09),_transparent_42%),linear-gradient(to_bottom,_#f8fafc,_#eef6f5)]" />
        <div className="relative w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-clinic-600 text-sm font-bold text-white shadow-sm">
              CA
            </div>
            <div>
              <p className="text-sm font-semibold text-text">Clinic Appointment System</p>
              <p className="text-xs text-text-muted">Patient & staff portal</p>
            </div>
          </div>

          <div className="rounded-[28px] border border-white/80 bg-white/95 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.10)] backdrop-blur sm:p-8">
            <div className="mb-7">
              <p className="text-sm font-semibold text-clinic-700">{eyebrow}</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-text">{title}</h1>
              <p className="mt-2 text-sm leading-6 text-text-muted">{description}</p>
            </div>
            {children}
            {footer && <div className="mt-7 border-t border-border pt-6">{footer}</div>}
          </div>

          <p className="mt-6 text-center text-xs text-text-muted">
            Demo workspace. Your mock data stays in this browser.
          </p>
        </div>
      </section>
    </div>
  )
}
