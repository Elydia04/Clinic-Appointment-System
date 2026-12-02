export default function PlaceholderPage({ title, description }) {
  return (
    <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-semibold text-text">{title}</h1>
      <p className="mt-2 text-sm text-text-muted">{description}</p>
      <div className="mt-6 rounded-xl border border-dashed border-border bg-surface-muted p-6 text-sm text-text-muted">
        This screen is wired into routing and ready for the next implementation pass.
      </div>
    </div>
  )
}
