import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { ArrowDownZA, ArrowUpAZ, ArrowUpDown, LayoutGrid, List, Plus, RefreshCw, RotateCcw, SearchX } from "lucide-react";
import { ScopedLink } from "@/app/navigation.jsx";
import { CodeBadge } from "./CodeBadge.jsx";
import { EmptyState, ListSkeleton, listButton } from "./ListStates.jsx";
import { Pagination, ROWS_PER_PAGE_OPTIONS } from "./Pagination.jsx";
import { SearchInput } from "./SearchInput.jsx";

const SORT_ICON = { az: ArrowUpAZ, za: ArrowDownZA, none: ArrowUpDown };

const valueOf = (item, field) => String((typeof field === "function" ? field(item) : item[field]) ?? "").toLowerCase();

function initialView(storageKey) {
  const saved = window.localStorage.getItem(storageKey);
  if (saved === "table" || saved === "grid") return saved;
  // Cards read better than a wide table on phones.
  return window.matchMedia("(max-width: 767px)").matches ? "grid" : "table";
}

function ViewButton({ active, onClick, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`rounded-[6px] p-2 transition-all ${active ? "bg-slate-900 text-white shadow-sm" : "text-slate-500 hover:text-slate-900"}`}
    >
      {children}
    </button>
  );
}

/** Icon tile, name (linked when `href` is given) and code: the first column / card heading. */
function Primary({ item, primary, icon: Icon }) {
  const { title, code, href, state, scope, subtitle } = primary(item);
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-[6px] bg-slate-100 text-slate-600 transition-colors group-hover:bg-red-50 group-hover:text-red-600">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {href ? (
            <ScopedLink to={href} state={state} scope={scope} className="truncate text-[14px] font-bold text-slate-900 hover:text-red-600">
              {title}
            </ScopedLink>
          ) : (
            <span className="truncate text-[14px] font-bold text-slate-900">{title}</span>
          )}
          <CodeBadge code={code} />
        </div>
        {subtitle && <p className="mt-0.5 truncate text-xs text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );
}

/**
 * The one list layout every listing page uses: search, table/card switch, Add, a summary line,
 * the rows (as a table or as cards), and pagination. No surrounding card: it sits on the page.
 *
 * - `swrKey(page, limit)` builds the cache key; `fetchPage(page, limit)` returns `{ [itemsKey]: [], pagination }`.
 * - Search filters the loaded page on `searchFields` (names or `item => value`); the backend paginates.
 * - `primary(item)` → `{ title, code?, href?, state?, scope?, subtitle? }` is the name column and card heading;
 *   following `href` selects the ids in `scope` first (see app/navigation.jsx).
 * - `columns` → `[{ header, render(item) }]` fill the other table cells and the card's details.
 * - `action(item)` renders the row's button (View, Edit…); `onOpen(item)` does the same thing and runs
 *   when the row or card itself is clicked (or focused and Enter pressed).
 * - `onTotal(total)` reports the record count, e.g. for a page header.
 * - `toolbar` is extra controls beside search (filters); change `resetKey` to go back to page 1.
 * - `emptyState` → `{ icon?, title, description?, action? }` replaces the "No … yet" message when the
 *   server returns nothing (e.g. when filters match nothing).
 */
export function DataList({
  swrKey,
  fetchPage,
  itemsKey,
  searchFields,
  searchPlaceholder,
  noun,
  icon,
  emptyDescription,
  onAdd,
  addLabel,
  primary,
  columns = [],
  action,
  sortable = false,
  toolbar,
  resetKey,
  onTotal,
  onOpen,
  emptyState,
}) {
  const searchRef = useRef(null);
  const storageKey = `list-view:${noun.many}`;
  const [view, setView] = useState(() => initialView(storageKey));
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("none");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);

  // A new resetKey (filters changed) goes back to page 1 in the same render, so no request
  // is made for the old page number with the new filters.
  const [lastResetKey, setLastResetKey] = useState(resetKey);
  if (resetKey !== lastResetKey) {
    setLastResetKey(resetKey);
    setPage(1);
  }

  const changeView = (next) => {
    setView(next);
    window.localStorage.setItem(storageKey, next);
  };

  // "/" focuses search, unless the user is typing or a drawer is open.
  useEffect(() => {
    const onKey = (event) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
      if (event.key === "/" && !typing && !document.querySelector('[aria-modal="true"]')) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { data, error, isLoading, mutate } = useSWR(swrKey(page, rowsPerPage), () => fetchPage(page, rowsPerPage), {
    keepPreviousData: true,
  });

  const items = useMemo(() => data?.[itemsKey] ?? [], [data, itemsKey]);
  const total = data?.pagination?.total ?? 0;
  useEffect(() => {
    if (data) onTotal?.(total);
  }, [data, total, onTotal]);
  const totalPages = data?.pagination?.totalPages ?? 0;
  const query = search.trim().toLowerCase();
  const rows = useMemo(() => {
    const found = query ? items.filter((item) => searchFields.some((field) => valueOf(item, field).includes(query))) : items;
    if (sort === "none") return found;
    const sorted = [...found].sort((a, b) => String(primary(a).title ?? "").localeCompare(String(primary(b).title ?? "")));
    return sort === "za" ? sorted.reverse() : sorted;
  }, [items, query, searchFields, sort, primary]);

  const from = total === 0 ? 0 : (page - 1) * rowsPerPage + 1;
  const to = Math.min(page * rowsPerPage, total);
  const title = noun.one[0].toUpperCase() + noun.one.slice(1);
  const SortIcon = SORT_ICON[sort];

  // The whole row/card opens the item, except clicks on its own links, buttons and inputs.
  const openProps = (item) =>
    onOpen
      ? {
          tabIndex: 0,
          onClick: (event) => {
            if (event.target.closest("a, button, input, select, textarea, label")) return;
            onOpen(item);
          },
          onKeyDown: (event) => {
            if (event.key === "Enter" && event.target === event.currentTarget) onOpen(item);
          },
        }
      : {};
  const openClass = onOpen ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-600/40" : "";

  const addButton = onAdd && (
    <button type="button" onClick={onAdd} className={listButton.add}>
      <Plus className="size-4" strokeWidth={2.5} />
      {addLabel ?? `Add ${title}`}
    </button>
  );

  let body;
  if (isLoading && !data) {
    body = <ListSkeleton label={`Loading ${noun.many}`} />;
  } else if (error && !data) {
    body = (
      <EmptyState
        icon={icon}
        title={`Couldn't load ${noun.many}`}
        description={error.message}
        action={
          <button type="button" className={listButton.secondary} onClick={() => mutate()}>
            <RefreshCw className="size-3.5" />
            Try again
          </button>
        }
      />
    );
  } else if (total === 0 && emptyState) {
    body = (
      <EmptyState
        icon={emptyState.icon ?? icon}
        title={emptyState.title}
        description={emptyState.description}
        action={emptyState.action && <div className="mt-4">{emptyState.action}</div>}
      />
    );
  } else if (total === 0) {
    body = <EmptyState icon={icon} title={`No ${noun.many} yet`} description={emptyDescription} action={addButton && <div className="mt-4">{addButton}</div>} />;
  } else if (rows.length === 0) {
    body = (
      <EmptyState
        icon={SearchX}
        title={`No ${noun.many} match your search`}
        description={totalPages > 1 ? `Search covers the ${noun.many} on this page. Check other pages too.` : "Try another search term."}
        action={
          <button type="button" className={listButton.secondary} onClick={() => setSearch("")}>
            <RotateCcw className="size-3.5" />
            Clear search
          </button>
        }
      />
    );
  } else if (view === "table") {
    body = (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-y border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">
                {sortable ? (
                  <button
                    type="button"
                    onClick={() => setSort((current) => (current === "az" ? "za" : "az"))}
                    className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider hover:text-slate-900"
                  >
                    {title}
                    <SortIcon className="size-3.5 text-slate-400" />
                  </button>
                ) : (
                  title
                )}
              </th>
              {columns.map((column) => (
                <th key={column.header} className="px-4 py-3">
                  {column.header}
                </th>
              ))}
              {action && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {rows.map((item) => (
              <tr key={item._id} className={`group transition-colors hover:bg-slate-50 ${openClass}`} {...openProps(item)}>
                <td className="px-4 py-3.5">
                  <Primary item={item} primary={primary} icon={icon} />
                </td>
                {columns.map((column) => (
                  <td key={column.header} className="px-4 py-3.5 text-slate-700">
                    {column.render(item) ?? <span className="text-slate-400">—</span>}
                  </td>
                ))}
                {action && <td className="px-4 py-3.5 text-right">{action(item)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  } else {
    body = (
      <ul className="grid grid-cols-1 gap-3 py-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((item) => (
          <li
            key={item._id}
            className={`group flex flex-col gap-3 rounded-[6px] border border-slate-200 p-4 transition-colors hover:border-slate-300 hover:bg-slate-50/60 ${openClass}`}
            {...openProps(item)}
          >
            <div className="flex items-start justify-between gap-3">
              <Primary item={item} primary={primary} icon={icon} />
              {action && <div className="shrink-0">{action(item)}</div>}
            </div>
            {columns.length > 0 && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-100 pt-3 text-sm">
                {columns.map((column) => (
                  <div key={column.header} className="min-w-0">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{column.header}</dt>
                    <dd className="mt-0.5 min-w-0 text-slate-700">{column.render(item) ?? <span className="text-slate-400">—</span>}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div>
      <div className="flex flex-col gap-3 pb-4 lg:flex-row lg:items-center">
        <SearchInput
          ref={searchRef}
          value={search}
          onChange={setSearch}
          placeholder={searchPlaceholder ?? `Search ${noun.many}...`}
          label={`Search ${noun.many}`}
          shortcut
        />
        {toolbar}
        <div className="flex items-center justify-between gap-2.5 lg:ml-auto">
          <div className="inline-flex items-center rounded-[6px] border border-slate-200 bg-slate-100 p-0.5" role="group" aria-label="Layout">
            <ViewButton active={view === "table"} onClick={() => changeView("table")} label="Table view">
              <List className="size-4" />
            </ViewButton>
            <ViewButton active={view === "grid"} onClick={() => changeView("grid")} label="Card view">
              <LayoutGrid className="size-4" />
            </ViewButton>
          </div>
          {addButton}
        </div>
      </div>

      {total > 0 && (
        <p className="pb-3 text-xs font-medium text-slate-500">
          Showing <span className="font-bold tabular-nums text-slate-900">{from} – {to}</span> of{" "}
          <span className="font-bold tabular-nums text-slate-900">{total}</span> {total === 1 ? noun.one : noun.many}
          {query && (
            <span>
              {" "}
              · {rows.length} {rows.length === 1 ? "match" : "matches"} on this page
            </span>
          )}
        </p>
      )}

      {body}

      {total > 0 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(value) => {
            setRowsPerPage(value);
            setPage(1);
          }}
        />
      )}
    </div>
  );
}
