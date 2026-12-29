/** Plain page title with a one-line description. `count` adds "· N registered" (`countLabel` changes the word). */
export function PageHeader({ title, description, count, countLabel = "registered", children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h1>
        {description && (
          <p className="mt-1 text-sm font-medium text-slate-600">
            {description}
            {typeof count === "number" && count > 0 && <span className="text-slate-400"> · {count} {countLabel}</span>}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
