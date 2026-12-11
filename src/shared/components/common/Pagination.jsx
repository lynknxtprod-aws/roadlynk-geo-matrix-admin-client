import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

export const ROWS_PER_PAGE_OPTIONS = [10, 25, 50];

/** Page numbers to show: first, last, and a window around the current page, with gaps as "…". */
function pageItems(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
  const items = [];
  sorted.forEach((page, index) => {
    if (index && page - sorted[index - 1] > 1) items.push(`gap-${page}`);
    items.push(page);
  });
  return items;
}

const arrowClass =
  "flex size-8 items-center justify-center rounded-[6px] border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40";

/** Footer for paged tables: rows-per-page picker and numbered pages. */
export function Pagination({ page, totalPages, onPageChange, rowsPerPage, onRowsPerPageChange }) {
  const pages = Math.max(1, totalPages);
  return (
    <div className="flex flex-col justify-between gap-3 border-t border-slate-200 pt-4 mt-1 text-xs text-slate-600 sm:flex-row sm:items-center">
      <div className="flex items-center gap-2">
        <span className="font-medium text-slate-500">Rows per page:</span>
        <div className="relative">
          <select
            value={rowsPerPage}
            onChange={(event) => onRowsPerPageChange(Number(event.target.value))}
            aria-label="Rows per page"
            className="cursor-pointer appearance-none rounded-[6px] border border-slate-200 bg-white py-1.5 pl-3 pr-7 font-semibold text-slate-800 focus:border-red-600 focus:outline-none"
          >
            {ROWS_PER_PAGE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3 -translate-y-1/2 text-slate-400" />
        </div>
      </div>

      <nav aria-label="Pagination" className="flex items-center gap-1.5 self-end sm:self-auto">
        <button type="button" className={arrowClass} disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
          <ChevronLeft className="size-4" />
        </button>
        {pageItems(page, pages).map((item) =>
          typeof item === "string" ? (
            <span key={item} className="px-1 text-slate-400">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === page ? "page" : undefined}
              className={
                item === page
                  ? "flex size-8 items-center justify-center rounded-[6px] bg-slate-900 text-xs font-bold text-white shadow-sm"
                  : "flex size-8 items-center justify-center rounded-[6px] border border-slate-200 bg-white text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              }
            >
              {item}
            </button>
          ),
        )}
        <button type="button" className={arrowClass} disabled={page >= pages} onClick={() => onPageChange(page + 1)} aria-label="Next page">
          <ChevronRight className="size-4" />
        </button>
      </nav>
    </div>
  );
}
