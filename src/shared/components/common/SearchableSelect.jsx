import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

/** A small searchable, single-select control for the app's form and filter fields. */
export function SearchableSelect({
  options = [],
  value = "",
  onChange,
  placeholder = "Select an option",
  searchPlaceholder = "Search options…",
  emptyLabel = "No options found.",
  disabled = false,
  className = "",
  required = false,
  name,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef(null);
  const searchRef = useRef(null);
  const selected = options.find((option) => String(option.value) === String(value));
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return options;
    return options.filter((option) =>
      `${option.label} ${option.description || ""}`.toLocaleLowerCase().includes(normalized),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("touchstart", closeOutside);
    searchRef.current?.focus();
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("touchstart", closeOutside);
    };
  }, [open]);

  const choose = (option) => {
    onChange?.(String(option.value));
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={rootRef} className={`relative w-full ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => {
          setOpen((current) => !current);
          setQuery("");
        }}
        className="flex h-10 w-full items-center justify-between gap-3 rounded-[6px] border border-input bg-background px-3 text-left text-sm text-foreground shadow-sm outline-none transition hover:border-accent/50 focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/15 disabled:cursor-not-allowed disabled:bg-secondary disabled:opacity-70"
      >
        <span className={`min-w-0 truncate ${selected ? "" : "text-muted-foreground"}`}>
          {selected?.label || placeholder}
        </span>
        <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && !disabled && (
        <div className="absolute left-0 top-[calc(100%+0.35rem)] z-[100] w-full min-w-56 overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-xl ring-1 ring-black/5">
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setOpen(false);
                if (event.key === "Enter" && filtered.length === 1) {
                  event.preventDefault();
                  choose(filtered[0]);
                }
              }}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground">
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <div role="listbox" className="max-h-60 overflow-y-auto p-1.5">
            {filtered.length ? filtered.map((option) => {
              const active = String(option.value) === String(value);
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => choose(option)}
                  className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${active ? "bg-accent/10 text-accent" : "text-foreground hover:bg-secondary"}`}
                >
                  <Check className={`size-4 shrink-0 ${active ? "opacity-100" : "opacity-0"}`} />
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {option.description && <span className="max-w-[40%] truncate text-xs text-muted-foreground">{option.description}</span>}
                </button>
              );
            }) : <p className="px-3 py-7 text-center text-sm text-muted-foreground">{emptyLabel}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
