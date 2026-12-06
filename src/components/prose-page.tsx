export function ProsePage({ title, lead, children, draft = false }: { title: string; lead?: string; children: React.ReactNode; draft?: boolean }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      {draft && (
        <p className="mb-6 rounded-xl bg-accent-50 px-4 py-2 text-sm text-accent-700">
          Draf awal. Teks final ditulis PM sebelum rilis.
        </p>
      )}
      <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h1>
      {lead && <p className="mt-3 text-lg text-muted">{lead}</p>}
      <div className="prose-vb mt-8 space-y-6 leading-relaxed">{children}</div>
    </div>
  );
}

export function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="mb-2 text-xl font-bold">{title}</h2>
      <div className="space-y-2 text-ink/90">{children}</div>
    </section>
  );
}
