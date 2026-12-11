import { forwardRef } from "react";
import { Search, X } from "lucide-react";

/** Search box with a clear button, used in list toolbars. `shortcut` shows a "/" hint while empty. */
export const SearchInput = forwardRef(function SearchInput({ value, onChange, placeholder, label, shortcut = false }, ref) {
  return (
    <div className="relative max-w-2xl flex-1">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
      <input
        ref={ref}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="w-full rounded-[6px] border border-slate-200 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus:border-red-600 focus:outline-none focus:ring-4 focus:ring-red-600/10"
      />
      <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center">
        {value ? (
          <button
            type="button"
            onClick={() => {
              onChange("");
              if (ref && typeof ref === "object") ref.current?.focus();
            }}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Clear search"
          >
            <X className="size-3.5" />
          </button>
        ) : (
          shortcut && (
            <kbd className="hidden rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-400 sm:inline-flex">
              /
            </kbd>
          )
        )}
      </div>
    </div>
  );
});
