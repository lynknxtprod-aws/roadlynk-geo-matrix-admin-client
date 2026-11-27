import { useState } from "react";
import useSWR from "swr";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Milestone,
  RefreshCw,
  Route,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getClients } from "../clients/clients.api.js";
import { Button } from "../../components/ui/Button.jsx";
import { getLanes } from "./lanes.api.js";
import {
  formatDistanceKm,
  formatDuration,
  formatSapKm,
} from "./lanes.domain.js";

const PAGE_SIZE = 20;
const LANE_PAGE_SIZE = 20;

async function getAllCompanyClients(companyId) {
  const first = await getClients(companyId, { page: 1, limit: 100 });
  const all = [...first.clients];
  for (
    let pageNumber = 2;
    pageNumber <= (first.pagination?.totalPages || 1);
    pageNumber += 1
  ) {
    const next = await getClients(companyId, { page: pageNumber, limit: 100 });
    all.push(...next.clients);
  }
  return all;
}

function ClientCard({ client, companyId }) {
  const target = `/companies/${encodeURIComponent(companyId)}/distance-configurator/clients/${encodeURIComponent(client._id)}/lanes`;
  const address = client.headOffice?.address;
  return (
    <article className="relative flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card px-4 py-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-card sm:px-5">
      <Link
        to={target}
        state={{ clientName: client.clientName }}
        aria-label={`Configure lanes for ${client.clientName}`}
        className="absolute inset-0 z-0 rounded-2xl"
      />
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent/10 font-display text-sm font-semibold text-accent">
          {client.clientName?.trim()?.charAt(0)?.toUpperCase() || "C"}
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold">
            {client.clientName}
          </p>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {client.clientCode || "No client code"}
          </p>
        </div>
      </div>
      {/* <div className="min-w-0 flex-1 text-sm text-muted-foreground sm:ml-6">
        <p className="truncate">
          {address?.city || "City not provided"}
          {address?.state ? `, ${address.state}` : ""}
        </p>
        <p className="mt-1 text-xs">Client zone: {client.zoneKm ?? "—"} km</p>
      </div> */}
      <span className="relative z-10 inline-flex h-9 items-center gap-2 rounded-lg border border-input bg-background px-3 text-xs font-medium shadow-sm">
        <Milestone className="size-3.5" />
        Configure lanes
        <ArrowRight className="size-3.5" />
      </span>
    </article>
  );
}

function CompanyLaneRow({ lane, companyId }) {
  const target = `/companies/${encodeURIComponent(companyId)}/distance-configurator/clients/${encodeURIComponent(lane.clientId)}/lanes/${encodeURIComponent(lane._id)}`;
  return (
    <Link
      to={target}
      state={{ clientName: lane.clientName }}
      className="grid gap-2 px-4 py-4 transition-colors hover:bg-secondary/30 sm:grid-cols-[minmax(10rem,1fr)_minmax(12rem,1.2fr)_7rem_7rem_7rem] sm:items-center sm:gap-4 sm:px-5"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">
          {lane.clientName || "Client"}
        </p>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {lane.from?.name || "Factory"} → {lane.to?.name || "Dealer"}
        </p>
      </div>
      <div className="min-w-0 text-sm">
        <p className="truncate">
          {lane.from?.name || "Factory"}{" "}
          <span className="text-muted-foreground">to</span>{" "}
          {lane.to?.name || "Dealer"}
        </p>
      </div>
      <div>
        <p className="text-[0.62rem] font-semibold uppercase tracking-wider text-muted-foreground sm:hidden">
          SAP
        </p>
        <p className="text-sm font-medium tabular-nums">
          {formatSapKm(lane.sapKm)}
        </p>
      </div>
      <div>
        <p className="text-[0.62rem] font-semibold uppercase tracking-wider text-muted-foreground sm:hidden">
          Road
        </p>
        <p className="text-sm font-medium tabular-nums">
          {formatDistanceKm(lane.route?.distanceMeters)}
        </p>
      </div>
      <div>
        <p className="text-[0.62rem] font-semibold uppercase tracking-wider text-muted-foreground sm:hidden">
          Duration
        </p>
        <p className="text-sm font-medium tabular-nums">
          {formatDuration(lane.route?.durationSeconds)}
        </p>
      </div>
    </Link>
  );
}

export function DistanceConfiguratorPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [lanePage, setLanePage] = useState(1);
  const [clientFilter, setClientFilter] = useState("");
  const { data, error, isLoading, mutate } = useSWR(
    ["distance-configurator-clients", companyId, page],
    ([, id, currentPage]) =>
      getClients(id, { page: currentPage, limit: PAGE_SIZE }),
  );
  const { data: allClients } = useSWR(
    ["distance-configurator-all-clients", companyId],
    ([, id]) => getAllCompanyClients(id),
  );
  const {
    data: laneData,
    error: laneError,
    isLoading: lanesLoading,
    mutate: mutateLanes,
  } = useSWR(
    ["company-lanes", companyId, clientFilter, lanePage],
    ([, id, filter, currentPage]) =>
      getLanes(id, {
        ...(filter ? { clientId: filter } : {}),
        page: currentPage,
        limit: LANE_PAGE_SIZE,
      }),
  );
  const clients = data?.clients || [];
  const pagination = data?.pagination;
  const total = pagination?.total || 0;
  const totalPages = pagination?.totalPages || 0;
  const lanes = laneData?.lanes || [];
  const lanePagination = laneData?.pagination;
  const laneTotal = lanePagination?.total || 0;
  const laneTotalPages = lanePagination?.totalPages || 0;
  const companyBase = `/companies/${encodeURIComponent(companyId)}`;
  const start = total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const end = Math.min(page * PAGE_SIZE, total);
  const laneStart = laneTotal ? (lanePage - 1) * LANE_PAGE_SIZE + 1 : 0;
  const laneEnd = Math.min(lanePage * LANE_PAGE_SIZE, laneTotal);

  const changeClientFilter = (value) => {
    setClientFilter(value);
    setLanePage(1);
  };

  return (
    <section className="mx-auto max-w-6xl space-y-10">
      <div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to={companyBase}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent"
            >
              <ArrowLeft className="size-3.5" />
              Company workspace
            </Link>
            <h1 className="font-display text-2xl font-semibold tracking-tight">
              Distance Configurator
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Select a client to configure factory-to-dealer lanes.
            </p>
          </div>
        </div>
        {isLoading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-24 animate-pulse rounded-xl bg-secondary"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
            <p className="text-sm font-medium">Couldn't load clients</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-destructive">
              {error.message}
            </p>
            <Button
              variant="secondary"
              className="mt-4"
              onClick={() => mutate()}
            >
              <RefreshCw />
              Try again
            </Button>
          </div>
        ) : clients.length === 0 ? (
          <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
            <Building2 className="mx-auto size-8 text-muted-foreground/50" />
            <p className="mt-3 text-sm font-medium">No clients available</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a client before configuring lanes.
            </p>
            <Button
              className="mt-4"
              onClick={() => navigate(`${companyBase}/clients/new`)}
            >
              Add client
            </Button>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Showing{" "}
                <strong className="text-foreground tabular-nums">
                  {start}–{end}
                </strong>{" "}
                of{" "}
                <strong className="text-foreground tabular-nums">
                  {total}
                </strong>{" "}
                clients
              </span>
              <span>
                Page {page} of {totalPages}
              </span>
            </div>
            <div className="grid gap-3">
              {clients.map((client) => (
                <ClientCard
                  key={client._id}
                  client={client}
                  companyId={companyId}
                />
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                <ArrowLeft />
                Previous
              </Button>
              <Button
                variant="secondary"
                disabled={!totalPages || page >= totalPages}
                onClick={() =>
                  setPage((value) => Math.min(totalPages, value + 1))
                }
              >
                Next
                <ArrowRight />
              </Button>
            </div>
          </>
        )}
      </div>

      {/* <div>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow text-accent">Company overview</p>
            <h2 className="mt-1 font-display text-xl font-semibold">
              All configured lanes
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Review lane configurations across all clients, or filter by
              client.
            </p>
          </div>
          <label className="block text-xs font-medium text-muted-foreground">
            Client filter
            <select
              className="mt-1 h-10 min-w-52 rounded-lg border border-input bg-background px-3 text-sm text-foreground"
              value={clientFilter}
              onChange={(event) => changeClientFilter(event.target.value)}
            >
              <option value="">All clients</option>
              {(allClients || clients).map((client) => (
                <option key={client._id} value={client._id}>
                  {client.clientName}
                </option>
              ))}
            </select>
          </label>
        </div>
        {lanesLoading ? (
          <div className="h-36 animate-pulse rounded-xl bg-secondary" />
        ) : laneError ? (
          <div className="rounded-xl border border-border/70 bg-card p-8 text-center">
            <p className="text-sm font-medium">Couldn't load company lanes</p>
            <p className="mt-1 text-sm text-destructive">{laneError.message}</p>
            <Button
              variant="secondary"
              className="mt-4"
              onClick={() => mutateLanes()}
            >
              <RefreshCw />
              Try again
            </Button>
          </div>
        ) : lanes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center">
            <Route className="mx-auto size-7 text-muted-foreground/50" />
            <p className="mt-2 text-sm font-medium">No lanes configured yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Create a lane from one of the client workspaces above.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Showing{" "}
                <strong className="text-foreground tabular-nums">
                  {laneStart}–{laneEnd}
                </strong>{" "}
                of{" "}
                <strong className="text-foreground tabular-nums">
                  {laneTotal}
                </strong>{" "}
                lanes
              </span>
              <span>
                Page {lanePage} of {laneTotalPages}
              </span>
            </div>
            <div className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-card">
              <div className="hidden grid-cols-[minmax(10rem,1fr)_minmax(12rem,1.2fr)_7rem_7rem_7rem] gap-4 border-b border-border bg-secondary/40 px-5 py-3 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:grid">
                <span>Client / Lane</span>
                <span>Factory to dealer</span>
                <span>SAP distance</span>
                <span>Road distance</span>
                <span>Duration</span>
              </div>
              <div className="divide-y divide-border/70">
                {lanes.map((lane) => (
                  <CompanyLaneRow
                    key={lane._id}
                    lane={lane}
                    companyId={companyId}
                  />
                ))}
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <Button
                variant="secondary"
                disabled={lanePage <= 1}
                onClick={() => setLanePage((value) => value - 1)}
              >
                <ArrowLeft />
                Previous
              </Button>
              <Button
                variant="secondary"
                disabled={!laneTotalPages || lanePage >= laneTotalPages}
                onClick={() =>
                  setLanePage((value) => Math.min(laneTotalPages, value + 1))
                }
              >
                Next
                <ArrowRight />
              </Button>
            </div>
          </>
        )}
      </div> */}
    </section>
  );
}
