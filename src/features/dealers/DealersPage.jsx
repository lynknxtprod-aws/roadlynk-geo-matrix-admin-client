import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { ArrowLeft, ArrowRight, Crosshair, Plus, RefreshCw, Store } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { getDealers } from "./dealers.api.js";
import { DEALER_PAGE_SIZE, dealerCoordinates, dealerInitials } from "./dealers.domain.js";
import { getClient } from "../clients/clients.api.js";
import { Button } from "../../components/ui/Button.jsx";

function DealerRow({ dealer, base, clientName }) {
  const point = dealerCoordinates(dealer);

  return (
    <article className="relative flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card px-4 py-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-card sm:px-5">
      <Link
        to={`${base}/${encodeURIComponent(dealer._id)}`}
        state={{ clientName }}
        aria-label={`Open ${dealer.dealerName} overview`}
        className="absolute inset-0 z-0 rounded-2xl"
      />
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent/10 font-display text-sm font-semibold text-accent">
          {dealerInitials(dealer.dealerName)}
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold">{dealer.dealerName}</p>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{dealer.dealerCode || "No dealer code"}</p>
        </div>
      </div>
      <span className={`relative z-10 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ${point ? "bg-emerald-500/10 text-emerald-700" : "bg-secondary text-muted-foreground"}`}>
        <Crosshair className="size-3.5" />
        {point ? "Coordinates set" : "Coordinates missing"}
      </span>
    </article>
  );
}

function DealerSkeleton() {
  return <div className="space-y-3" aria-busy="true" aria-label="Loading dealers">{[0, 1, 2].map((item) => <div key={item} className="h-24 animate-pulse rounded-xl bg-secondary" />)}</div>;
}

export function DealersPage() {
  const { companyId, clientId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [page, setPage] = useState(1);
  const { data, error, isLoading, mutate } = useSWR(
    ["dealers", companyId, clientId, page],
    ([, company, client, currentPage]) => getDealers(company, client, { page: currentPage, limit: DEALER_PAGE_SIZE }),
  );
  const { data: client } = useSWR(
    ["client", companyId, clientId],
    ([, company, id]) => getClient(company, id),
  );

  const dealers = data?.dealers ?? [];
  const pagination = data?.pagination;
  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 0;
  const start = total === 0 ? 0 : (page - 1) * DEALER_PAGE_SIZE + 1;
  const end = Math.min(page * DEALER_PAGE_SIZE, total);
  const clientName = client?.clientName || location.state?.clientName;
  const base = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/dealers`;

  return (
    <section className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/companies/${encodeURIComponent(companyId)}/clients`} className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent">
            <ArrowLeft className="size-3.5" />Clients
          </Link>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Dealers</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {clientName ? `Dealers registered under ${clientName}.` : "Dealers registered under this client."}
          </p>
        </div>
        <Button onClick={() => navigate(`${base}/new`, { state: { clientName } })}><Plus />Add dealer</Button>
      </div>

      {isLoading ? <DealerSkeleton /> : error ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
          <p className="text-sm font-medium">Couldn't load dealers</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-destructive">{error.message}</p>
          <Button variant="secondary" className="mt-4" onClick={() => mutate()}><RefreshCw />Try again</Button>
        </div>
      ) : dealers.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
          <Store className="mx-auto size-8 text-muted-foreground/50" />
          <p className="mt-3 text-sm font-medium">No dealers registered</p>
          <p className="mt-1 text-sm text-muted-foreground">Add the first dealer for this client.</p>
          <Button className="mt-4" onClick={() => navigate(`${base}/new`, { state: { clientName } })}><Plus />Add dealer</Button>
        </div>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>Showing <strong className="text-foreground tabular-nums">{start}–{end}</strong> of <strong className="text-foreground tabular-nums">{total}</strong> dealers</span>
            <span>Page {page} of {totalPages}</span>
          </div>
          <div className="grid gap-3">{dealers.map((dealer) => <DealerRow key={dealer._id} dealer={dealer} base={base} clientName={clientName} />)}</div>
          <div className="mt-5 flex items-center justify-between">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}><ArrowLeft />Previous</Button>
            <Button variant="secondary" disabled={!totalPages || page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Next<ArrowRight /></Button>
          </div>
        </>
      )}
    </section>
  );
}
