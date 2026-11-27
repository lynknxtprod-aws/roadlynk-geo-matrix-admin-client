import { useState } from "react";
import useSWR from "swr";
import { ArrowLeft, ArrowRight, ArrowUpRight, Clock3, Factory, MapPin, Milestone, Plus, RefreshCw, Route } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { getClient } from "../clients/clients.api.js";
import { Button } from "../../components/ui/Button.jsx";
import { getLanes } from "./lanes.api.js";
import { formatDistanceKm, formatDuration, formatSapKm, LANE_PAGE_SIZE } from "./lanes.domain.js";

function LaneCard({ lane, basePath }) {
  return (
    <Link
      to={`${basePath}/${encodeURIComponent(lane._id)}`}
      aria-label={`Open lane ${lane.from?.name || "Factory"} to ${lane.to?.name || "Dealer"}`}
      className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card px-4 py-5 text-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent"><Route className="size-5" /></span>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold">{lane.from?.name || "Factory"} <ArrowUpRight className="inline size-3.5 text-muted-foreground" /> {lane.to?.name || "Dealer"}</p>
            <p className="mt-1 text-xs text-muted-foreground">{lane.clientName || "Client"}</p>
          </div>
        </div>
        <span className="rounded-md bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">Configured</span>
      </div>
      <div className="grid gap-3 border-t border-border/70 pt-4 sm:grid-cols-3">
        <div><p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">SAP distance</p><p className="mt-1 text-sm font-semibold tabular-nums">{formatSapKm(lane.sapKm)}</p></div>
        <div><p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Road distance</p><p className="mt-1 text-sm font-semibold tabular-nums">{formatDistanceKm(lane.route?.distanceMeters)}</p></div>
        <div><p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Estimated duration</p><p className="mt-1 flex items-center gap-1.5 text-sm font-semibold tabular-nums"><Clock3 className="size-3.5 text-muted-foreground" />{formatDuration(lane.route?.durationSeconds)}</p></div>
      </div>
    </Link>
  );
}

export function LanesPage() {
  const { companyId, clientId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const clientNameFromState = location.state?.clientName;
  const { data: client, error: clientError } = useSWR(["client", companyId, clientId], ([, company, id]) => getClient(company, id));
  const { data, error, isLoading, mutate } = useSWR(["lanes", companyId, clientId, page], ([, company, client, currentPage]) => getLanes(company, { clientId: client, page: currentPage, limit: LANE_PAGE_SIZE }));
  const lanes = data?.lanes || [];
  const pagination = data?.pagination;
  const total = pagination?.total || 0;
  const totalPages = pagination?.totalPages || 0;
  const clientName = client?.clientName || clientNameFromState;
  const clientPath = `/companies/${encodeURIComponent(companyId)}/distance-configurator`;
  const basePath = `${clientPath}/clients/${encodeURIComponent(clientId)}/lanes`;
  const start = total ? (page - 1) * LANE_PAGE_SIZE + 1 : 0;
  const end = Math.min(page * LANE_PAGE_SIZE, total);

  return (
    <section className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link to={clientPath} className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent"><ArrowLeft className="size-3.5" />Distance Configurator</Link>
          <p className="text-xs font-medium text-muted-foreground">{clientName || "Client"}</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Lanes</h1>
          <p className="mt-1 text-sm text-muted-foreground">Factory-to-dealer distance configurations for this client.</p>
        </div>
        <Button onClick={() => navigate(`${basePath}/new`, { state: { clientName } })}><Plus />Add lane</Button>
      </div>
      {clientError ? <div className="mb-4 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">Couldn't load client details: {clientError.message}</div> : null}
      {isLoading ? (
        <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((item) => <div key={item} className="h-32 animate-pulse rounded-2xl bg-secondary" />)}</div>
      ) : error ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card"><p className="text-sm font-medium">Couldn't load lanes</p><p className="mx-auto mt-1 max-w-md text-sm text-destructive">{error.message}</p><Button variant="secondary" className="mt-4" onClick={() => mutate()}><RefreshCw />Try again</Button></div>
      ) : lanes.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card"><Milestone className="mx-auto size-8 text-muted-foreground/50" /><p className="mt-3 text-sm font-medium">No lanes configured</p><p className="mt-1 text-sm text-muted-foreground">Create a lane by connecting one factory to one dealer.</p><Button className="mt-4" onClick={() => navigate(`${basePath}/new`, { state: { clientName } })}><Plus />Create first lane</Button></div>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground"><span>Showing <strong className="text-foreground tabular-nums">{start}–{end}</strong> of <strong className="text-foreground tabular-nums">{total}</strong> lanes</span><span>Page {page} of {totalPages}</span></div>
          <div className="grid gap-3">{lanes.map((lane) => <LaneCard key={lane._id} lane={lane} basePath={basePath} />)}</div>
          <div className="mt-5 flex items-center justify-between"><Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}><ArrowLeft />Previous</Button><Button variant="secondary" disabled={!totalPages || page >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>Next<ArrowRight /></Button></div>
        </>
      )}
    </section>
  );
}
