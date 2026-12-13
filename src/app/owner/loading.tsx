export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" role="status" aria-label="Memuat">
      <div className="h-8 w-48 rounded-xl bg-line" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-card bg-line" />)}</div>
      <div className="h-64 rounded-card bg-line" />
    </div>
  );
}
