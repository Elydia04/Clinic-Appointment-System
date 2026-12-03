import { useEffect, useState } from 'react'
import { PencilSimple, Plus, Stethoscope, Trash } from '@phosphor-icons/react'
import Button from '../../components/Button'
import FormField from '../../components/FormField'
import Loader from '../../components/Loader'
import Modal from '../../components/Modal'
import { toast } from '../../store/useToastStore'
import { useDoctorStore } from '../../store/useDoctorStore'

const emptyForm = { name: '', specialty: '', bio: '', avatarUrl: '' }

function DoctorAvatar({ name, avatarUrl, className = 'h-16 w-16' }) {
  const initials = name?.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('') || 'DR'
  if (avatarUrl) {
    return <img src={avatarUrl} alt={name} loading="lazy" decoding="async" className={`${className} rounded-2xl object-cover ring-1 ring-border`} />
  }
  return (
    <div className={`${className} flex items-center justify-center rounded-2xl bg-clinic-100 text-lg font-semibold text-clinic-800 ring-1 ring-clinic-200`}>
      {initials}
    </div>
  )
}

export default function ManageDoctors() {
  const { doctors, loading, error, fetchDoctors, createDoctor, updateDoctor, deleteDoctor } = useDoctorStore()
  const [formOpen, setFormOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => { fetchDoctors().catch(() => {}) }, [fetchDoctors])

  const openAdd = () => { setEditing(null); setForm(emptyForm); setErrors({}); setFormOpen(true) }
  const openEdit = (doc) => { setEditing(doc); setForm({ name: doc.name || '', specialty: doc.specialty || '', bio: doc.bio || '', avatarUrl: doc.avatarUrl || '' }); setErrors({}); setFormOpen(true) }

  const validate = () => {
    const next = {}
    if (!form.name.trim()) next.name = 'Name is required.'
    if (!form.specialty.trim()) next.specialty = 'Specialty is required.'
    return next
  }

  const onChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }))
    setErrors((p) => ({ ...p, [e.target.name]: '' }))
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    const next = validate()
    if (Object.keys(next).length) return setErrors(next)
    setSaving(true)
    try {
      if (editing) { await updateDoctor(editing.id, form); toast.success('Doctor updated.') }
      else { await createDoctor(form); toast.success('Doctor added.') }
      setFormOpen(false)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to save doctor.')
    } finally { setSaving(false) }
  }

  const onDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try { await deleteDoctor(deleteTarget.id); toast.success('Doctor deleted.'); setDeleteTarget(null) }
    catch (err) { toast.error(err.response?.data?.message || 'Unable to delete doctor.') }
    finally { setDeleting(false) }
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-clinic-700">Admin</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-text">Manage doctors</h2>
          <p className="mt-1 text-sm text-text-muted">Add, edit, or remove doctors from the clinic roster.</p>
        </div>
        <Button onClick={openAdd}><Plus size={16} weight="bold" /> Add doctor</Button>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading && doctors.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-10 shadow-sm"><Loader label="Loading doctors" /></div>
      ) : doctors.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white p-10 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-clinic-50 text-clinic-700"><Stethoscope size={24} weight="duotone" /></div>
          <p className="text-sm font-medium text-text">No doctors yet</p>
          <p className="mt-1 text-sm text-text-muted">Add your first doctor to start managing availability and bookings.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {doctors.map((doc, i) => (
            <article key={doc.id} className={`group flex flex-col rounded-2xl border border-border bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-clinic-200 hover:shadow-lg animate-fade-up stagger-${(i % 4) + 1}`}>
              <div className="flex items-start gap-4">
                <DoctorAvatar name={doc.name} avatarUrl={doc.avatarUrl} />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-base font-semibold text-text">{doc.name}</h3>
                  <p className="mt-1 inline-flex rounded-full bg-clinic-50 px-2.5 py-1 text-xs font-medium text-clinic-700 ring-1 ring-clinic-100">{doc.specialty}</p>
                </div>
              </div>
              <p className="mt-4 flex-1 text-sm leading-6 text-text-muted line-clamp-3">{doc.bio || 'No bio added yet.'}</p>
              <div className="mt-5 flex items-center justify-end gap-2 border-t border-border pt-4">
                <button type="button" onClick={() => openEdit(doc)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-text-muted transition hover:bg-clinic-50 hover:text-clinic-700">
                  <PencilSimple size={16} weight="duotone" /> Edit
                </button>
                <button type="button" onClick={() => setDeleteTarget(doc)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-text-muted transition hover:bg-red-50 hover:text-red-600">
                  <Trash size={16} weight="duotone" /> Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit doctor' : 'Add doctor'}
        footer={<><Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button><Button type="submit" form="doctor-form" loading={saving}>{editing ? 'Save changes' : 'Add doctor'}</Button></>}>
        <form id="doctor-form" className="space-y-4" onSubmit={onSubmit} noValidate>
          <div className="flex items-center gap-4 rounded-xl bg-slate-50 p-3">
            <DoctorAvatar name={form.name || 'Doctor'} avatarUrl={form.avatarUrl} className="h-14 w-14" />
            <p className="text-xs text-text-muted">Profile preview. Add an image URL to show a photo.</p>
          </div>
          <FormField label="Full name" id="doc-name" error={errors.name}>
            <input id="doc-name" name="name" value={form.name} onChange={onChange} className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none transition focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100" placeholder="Dr. Jane Smith" />
          </FormField>
          <FormField label="Specialty" id="doc-specialty" error={errors.specialty}>
            <input id="doc-specialty" name="specialty" value={form.specialty} onChange={onChange} className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none transition focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100" placeholder="General Medicine" />
          </FormField>
          <FormField label="Profile image URL" id="doc-avatar">
            <input id="doc-avatar" name="avatarUrl" value={form.avatarUrl} onChange={onChange} className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none transition focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100" placeholder="https://..." />
          </FormField>
          <FormField label="Bio" id="doc-bio">
            <textarea id="doc-bio" name="bio" value={form.bio} onChange={onChange} rows={3} className="w-full rounded-xl border border-border px-4 py-3 text-sm outline-none transition focus:border-clinic-400 focus:ring-4 focus:ring-clinic-100" placeholder="Short professional bio" />
          </FormField>
        </form>
      </Modal>

      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete doctor" size="sm"
        footer={<><Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" loading={deleting} onClick={onDelete}>Delete</Button></>}>
        <p className="text-sm leading-6 text-text-muted">
          Are you sure you want to delete <span className="font-medium text-text">{deleteTarget?.name}</span>? Doctors with upcoming pending or approved appointments cannot be deleted.
        </p>
      </Modal>
    </div>
  )
}
