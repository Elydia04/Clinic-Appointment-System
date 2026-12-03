import { useEffect, useState } from 'react'
import { ArrowRight, MagnifyingGlass, Stethoscope } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import Loader from '../../components/Loader'
import { useDoctorStore } from '../../store/useDoctorStore'

function DoctorAvatar({ name, avatarUrl }) {
  const initials = name?.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('') || 'DR'
  if (avatarUrl) {
    return <img src={avatarUrl} alt={name} loading="lazy" decoding="async" className="h-16 w-16 rounded-2xl object-cover ring-1 ring-border" />
  }
  return (
    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-clinic-100 text-lg font-semibold text-clinic-800 ring-1 ring-clinic-200">
      {initials}
    </div>
  )
}

export default function Doctors() {
  const { doctors, loading, error, fetchDoctors } = useDoctorStore()
  const [search, setSearch] = useState('')

  useEffect(() => { fetchDoctors().catch(() => {}) }, [fetchDoctors])

  const filtered = doctors.filter((d) => {
    const q = search.toLowerCase()
    return !q || d.name?.toLowerCase().includes(q) || d.specialty?.toLowerCase().includes(q)
  })

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <p className="text-sm font-semibold text-clinic-700">Patient portal</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-text">Find a doctor</h2>
        <p className="mt-1 text-sm text-text-muted">Browse our clinic roster and book an available appointment slot.</p>
      </div>

      <div className="relative max-w-sm">
        <MagnifyingGlass size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or specialty…"
          className="w-full rounded-xl border border-border bg-white py-3 pl-10 pr-4 text-sm outline-none transition focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}{' '}
          <button type="button" onClick={() => fetchDoctors()} className="underline">Retry</button>
        </div>
      )}

      {loading && doctors.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-10 shadow-sm"><Loader label="Loading doctors" /></div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-10 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-clinic-50 text-clinic-700">
            <Stethoscope size={24} weight="duotone" />
          </div>
          <p className="text-sm font-medium text-text">{search ? 'No doctors match your search' : 'No doctors available'}</p>
          <p className="mt-1 text-sm text-text-muted">{search ? 'Try a different name or specialty.' : 'Check back later.'}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((doc, i) => (
            <Link
              key={doc.id}
              to={`/doctors/${doc.id}`}
              className={`group flex flex-col rounded-2xl border border-border bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-clinic-200 hover:shadow-lg animate-fade-up stagger-${(i % 4) + 1}`}
            >
              <div className="flex items-start gap-4">
                <DoctorAvatar name={doc.name} avatarUrl={doc.avatarUrl} />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-base font-semibold text-text group-hover:text-clinic-800">{doc.name}</h3>
                  <p className="mt-1 inline-flex rounded-full bg-clinic-50 px-2.5 py-1 text-xs font-medium text-clinic-700 ring-1 ring-clinic-100">
                    {doc.specialty}
                  </p>
                </div>
              </div>
              <p className="mt-4 flex-1 text-sm leading-6 text-text-muted line-clamp-3">
                {doc.bio || 'No bio added yet.'}
              </p>
              <span className="mt-5 inline-flex items-center gap-1 border-t border-border pt-4 text-sm font-semibold text-clinic-700">
                View profile &amp; book <ArrowRight size={14} weight="bold" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
