/** Text input with an uppercase label, optional leading icon, and an error or hint line. */
export function FormField({ name, label, icon: Icon, error, hint, required = true, mono, className = "", idPrefix = "field", ...inputProps }) {
  const id = `${idPrefix}-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700">
        {label} {required && <span className="text-red-600">*</span>}
      </label>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />}
        <input
          id={id}
          name={name}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          className={`w-full rounded-[6px] border py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-red-600/10 ${
            error ? "border-red-400 focus:border-red-600" : "border-slate-200 focus:border-red-600"
          } ${Icon ? "pl-10 pr-3.5" : "px-3.5"} ${mono ? "font-mono" : ""}`}
          {...inputProps}
        />
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} className={`mt-1 text-[11px] ${error ? "text-red-600" : "text-slate-400"}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

/** Small segmented control, e.g. Address / Coordinates / Both. `options` is [[value, label], ...]. */
export function SegmentedControl({ value, onChange, options, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-slate-200/80 bg-slate-100 p-1">
      {options.map(([optionValue, optionLabel]) => (
        <button
          key={optionValue}
          type="button"
          role="radio"
          aria-checked={value === optionValue}
          onClick={() => onChange(optionValue)}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${value === optionValue ? "bg-slate-900 text-white shadow-sm" : "text-slate-500 hover:text-slate-900"}`}
        >
          {optionLabel}
        </button>
      ))}
    </div>
  );
}
