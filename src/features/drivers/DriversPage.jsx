import { useState } from "react";
import useSWR from "swr";
import { ArrowLeft, ArrowRight, IdCard, Plus, RefreshCw, Search, UserRound } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { getDrivers, DRIVER_PAGE_SIZE } from "./drivers.api.js";
import { Button } from "../../components/ui/Button.jsx";

function DriverRow({ driver }) {
  return (
    <article className="grid gap-3 rounded-2xl border border-border/70 bg-card px-4 py-5 shadow-sm transition-all hover:border-accent/40 hover:shadow-card sm:px-5 lg:grid-cols-[minmax(12rem,1fr)_minmax(12rem,1fr)_minmax(12rem,1fr)] lg:items-center lg:gap-6">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent"><UserRound className="size-5" /></span>
        <div className="min-w-0"><p className="truncate font-display text-sm font-semibold">{driver.driverName}</p><p className="mt-1 truncate text-xs text-muted-foreground">{driver.mobileNumber}</p></div>
      </div>
      <div className="min-w-0"><p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Email</p><p className="mt-1 break-all text-sm">{driver.email}</p></div>
      <div className="min-w-0"><p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Licence number</p><p className="mt-1 break-all font-mono text-sm">{driver.licenceNumber}</p></div>
    </article>
  );
}

export function DriversPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const { data, error, isLoading, mutate } = useSWR(
    ["drivers", companyId, page],
    ([, id, currentPage]) => getDrivers(id, { page: currentPage, limit: DRIVER_PAGE_SIZE }),
  );
  const drivers = data?.drivers ?? [];
  const pagination = data?.pagination;
  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 0;
  const query = search.trim().toLowerCase();
  const filtered = query ? drivers.filter((driver) => [driver.driverName, driver.mobileNumber, driver.email, driver.licenceNumber].some((value) => value?.toLowerCase().includes(query))) : drivers;
  const start = total ? (page - 1) * DRIVER_PAGE_SIZE + 1 : 0;
  const end = Math.min(page * DRIVER_PAGE_SIZE, total);

  return (
    <section className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/companies/${encodeURIComponent(companyId)}`} className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent"><ArrowLeft className="size-3.5" />Company workspace</Link>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Drivers</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage drivers registered under this company.</p>
        </div>
        <Button onClick={() => navigate(`/companies/${encodeURIComponent(companyId)}/drivers/new`)}><Plus />Add driver</Button>
      </div>

      {!isLoading && !error && drivers.length > 0 && (
        <>
          <div className="relative mb-4"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, mobile, email or licence" aria-label="Search drivers" className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm shadow-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20" /></div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>Showing <strong className="tabular-nums text-foreground">{start}–{end}</strong> of <strong className="tabular-nums text-foreground">{total}</strong> drivers{query ? ` · ${filtered.length} match this page` : ""}</span><span>Page {page} of {totalPages}</span></div>
        </>
      )}

      {isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading drivers">{[0, 1, 2].map((item) => <div key={item} className="h-24 animate-pulse rounded-2xl bg-secondary" />)}</div>
      ) : error ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card"><p className="text-sm font-medium">Couldn't load drivers</p><p className="mx-auto mt-1 max-w-md text-sm text-destructive">{error.message}</p><Button variant="secondary" className="mt-4" onClick={() => mutate()}><RefreshCw />Try again</Button></div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card"><IdCard className="mx-auto size-8 text-muted-foreground/50" /><p className="mt-3 text-sm font-medium">{query ? "No drivers match your search" : total ? "No drivers on this page" : "No drivers registered"}</p><p className="mt-1 text-sm text-muted-foreground">{query ? "Try a different name, mobile, email or licence number." : "Register the first driver for this company."}</p>{!query && total === 0 && <Button className="mt-4" onClick={() => navigate(`/companies/${encodeURIComponent(companyId)}/drivers/new`)}><Plus />Add driver</Button>}</div>
      ) : (
        <>
          <div className="grid gap-3">{filtered.map((driver) => <DriverRow key={driver._id} driver={driver} />)}</div>
          <div className="mt-5 flex items-center justify-between"><Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ArrowLeft />Previous</Button><Button variant="secondary" disabled={!totalPages || page >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>Next<ArrowRight /></Button></div>
        </>
      )}
    </section>
  );
}
