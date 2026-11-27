import { useState } from "react";
import useSWR from "swr";
import { ArrowLeft, ArrowRight, Clock3, MapPin, RefreshCw, Truck as TruckIcon } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";

import { Button } from "../../components/ui/Button.jsx";
import { getTruckById, getTruckTripHistory, TRIP_HISTORY_PAGE_SIZE } from "../trucks/trips.api.js";
import { truckProviderLabel } from "../trucks/trucks.domain.js";

function formatDate(value, withTime = true) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

function TripCard({ trip, companyId, truckId }) {
  const active = trip.status === "active";
  const basePath = `/companies/${encodeURIComponent(companyId)}/trips/${encodeURIComponent(trip.tripId)}`;
  return (
    <Link
      to={basePath}
      state={{ truckId, truckNumber: trip.truck?.truckNumber }}
      className={`block rounded-2xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-5 ${active ? "border-emerald-500/70 ring-1 ring-emerald-500/15" : "border-border/70 hover:border-accent/40"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-base font-semibold">{trip.dcNumber || "Trip without DC"}</p>
          <p className="mt-1 text-xs text-muted-foreground">Trip started {formatDate(trip.startedAt)}</p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${active ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-950/50 dark:text-emerald-300" : "bg-secondary text-muted-foreground"}`}>
          {active && <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />}
          {active ? "Active trip" : trip.status === "closed" ? "Completed" : trip.status || "—"}
        </span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <MapPin className="mt-0.5 size-4 shrink-0 text-emerald-600" />
          <div className="min-w-0">
            <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">From · Factory</p>
            <p className="mt-1 truncate text-sm font-medium">{trip.factory?.factoryName || "Factory not available"}</p>
          </div>
        </div>
        <div className="flex min-w-0 items-start gap-2.5">
          <Clock3 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">{active ? "Trip started" : "Trip completed"}</p>
            <p className="mt-1 text-sm font-medium">{formatDate(active ? trip.startedAt : trip.closedAt || trip.startedAt)}</p>
          </div>
        </div>
      </div>
      <div className="mt-4 flex justify-end border-t border-border pt-3 text-xs">
        <span className="font-medium text-accent">View trip details <span aria-hidden="true">→</span></span>
      </div>
    </Link>
  );
}

export function TruckTripsPage() {
  const { companyId, truckId } = useParams();
  const location = useLocation();
  const passedTruck = location.state?.truck;
  const [page, setPage] = useState(1);
  const { data: truck, error: truckError } = useSWR(
    passedTruck ? null : ["truck-by-id", companyId, truckId],
    ([, id, truckKey]) => getTruckById(id, truckKey),
  );
  const { data, error, isLoading, mutate } = useSWR(
    ["truck-trip-history", companyId, truckId, page],
    ([, id, truckKey, currentPage]) => getTruckTripHistory(id, truckKey, { page: currentPage, limit: TRIP_HISTORY_PAGE_SIZE }),
  );
  const selectedTruck = passedTruck || truck;
  const trips = data?.trips || [];
  const pagination = data?.pagination;
  const totalPages = Number(pagination?.totalPages) || 1;
  const total = Number(pagination?.total) || 0;
  const basePath = `/companies/${encodeURIComponent(companyId)}/trucks`;

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <div>
        <Link to={basePath} className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent"><ArrowLeft className="size-3.5" />Back to trucks</Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight">Truck trip history</h1>
            <p className="mt-1 text-sm text-muted-foreground">All recorded trips for the selected truck.</p>
          </div>
          {selectedTruck && <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm shadow-sm"><TruckIcon className="size-4 text-accent" /><span className="font-semibold">{selectedTruck.truckNumber}</span><span className="text-muted-foreground">· {truckProviderLabel(selectedTruck.truckProvider)}</span></div>}
        </div>
      </div>

      {truckError && <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-amber-700">Truck information could not be loaded. Trip history is still available.</div>}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{total.toLocaleString("en-IN")} trips recorded</span>
        {data && <span>Page {page} of {totalPages}</span>}
      </div>

      {isLoading ? (
        <div className="grid gap-3" aria-busy="true">{[0, 1, 2].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl bg-secondary" />)}</div>
      ) : error ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-14 text-center shadow-card"><p className="text-sm font-semibold">Couldn't load trip history</p><p className="mt-1 text-sm text-destructive">{error.message}</p><Button variant="secondary" className="mt-4" onClick={() => mutate()}><RefreshCw />Try again</Button></div>
      ) : trips.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card"><TruckIcon className="mx-auto size-8 text-muted-foreground/50" /><p className="mt-3 text-sm font-semibold">No trips found for this truck</p><p className="mt-1 text-sm text-muted-foreground">Trips will appear here once the truck has an associated trip.</p></div>
      ) : (
        <>
          <div className="grid gap-3">{trips.map((trip) => <TripCard key={trip.tripId} trip={trip} companyId={companyId} truckId={truckId} />)}</div>
          <div className="flex items-center justify-between border-t border-border pt-4">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ArrowLeft />Previous</Button>
            <span className="text-xs text-muted-foreground">Page {page} of {totalPages}</span>
            <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>Next<ArrowRight /></Button>
          </div>
        </>
      )}
    </section>
  );
}
