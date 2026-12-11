/** Short record code (company, client, factory, dealer) in a small mono chip. */
export function CodeBadge({ code }) {
  if (!code) return null;
  return (
    <span className="inline-flex items-center rounded-md border border-slate-200/90 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-slate-700">
      {code}
    </span>
  );
}
