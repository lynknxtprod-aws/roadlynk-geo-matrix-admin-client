/** Centered empty / error message for a list card. */
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="px-6 py-14 text-center">
      <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon className="size-6" />
      </div>
      <h3 className="text-sm font-bold text-slate-900">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">{description}</p>
      {action}
    </div>
  );
}

/** Placeholder rows while a list loads. */
export function ListSkeleton({ label }) {
  return (
    <ul className="divide-y divide-slate-100" aria-busy="true" aria-label={label}>
      {[0, 1, 2, 3].map((item) => (
        <li key={item} className="flex items-center gap-4 px-4 py-4">
          <span className="size-9 animate-pulse rounded-[6px] bg-slate-100" />
          <span className="h-4 w-48 animate-pulse rounded bg-slate-100" />
          <span className="ml-auto h-4 w-24 animate-pulse rounded bg-slate-100" />
        </li>
      ))}
    </ul>
  );
}

export const listButton = {
  add: "inline-flex items-center justify-center gap-2 rounded-[6px] bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-red-600/25 transition-all hover:-translate-y-0.5 hover:bg-red-700 active:bg-red-800",
  secondary:
    "mt-4 inline-flex items-center gap-1.5 rounded-[6px] border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50",
  view: "inline-flex items-center gap-1.5 rounded-[6px] border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-all hover:border-red-200 hover:bg-red-50/60 hover:text-red-600",
};
