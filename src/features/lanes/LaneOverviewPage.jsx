import useSWR from "swr";
import { Clock3, Crosshair, MapPin, Pencil, RefreshCw, Route } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import { getLane } from "./lanes.api.js";
import { endpointCoordinates, formatDistanceKm, formatDuration, formatSapKm, laneRoutePoints } from "./lanes.domain.js";
import { LaneRouteMap } from "./components/LaneRouteMap.jsx";

const secondaryButton =
  "inline-flex items-center gap-2 rounded-[6px] border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50";

function Stat({ icon: Icon, label, children }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        <Icon className="size-3.5" />
        {label}
      </dt>
      <dd className="mt-1 text-lg font-bold tabular-nums text-slate-900">{children}</dd>
    </div>
  );
}

/** One lane: its distances, then the saved route on the map. Navigation back is in the breadcrumb. */
export function LaneOverviewPage() {
  const { companyId, clientId, laneId } = useParams();
  const location = useLocation();
  const clientName = location.state?.clientName;
  const basePath = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/lanes`;
  const { data: lane, error, isLoading, mutate } = useSWR(["lane", companyId, laneId], ([, company, id]) => getLane(company, id));

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5" aria-busy="true">
        <div className="h-16 animate-pulse rounded-[6px] bg-slate-100" />
        <div className="h-80 animate-pulse rounded-[6px] bg-slate-100" />
      </div>
    );
  }
  if (error || !lane) {
    return (
      <div className="mx-auto max-w-lg px-6 py-14 text-center">
        <p className="text-sm font-bold text-slate-900">{error ? "Couldn't load this lane" : "Lane not found"}</p>
        <p className="mt-1 text-xs text-slate-500">{error?.message || "It may have been removed, or the link is incorrect."}</p>
        <div className="mt-5 flex justify-center gap-3">
          {error && (
            <button type="button" className={secondaryButton} onClick={() => mutate()}>
              <RefreshCw className="size-4" />
              Try again
            </button>
          )}
          <Link to={basePath} state={{ clientName }} className={secondaryButton}>
            Back to lanes
          </Link>
        </div>
      </div>
    );
  }

  const from = endpointCoordinates(lane.from);
  const to = endpointCoordinates(lane.to);
  const points = laneRoutePoints(lane.route);
  const routes = points.length >= 2 ? [{ points }] : [];
  const route = lane.route ?? {};

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {lane.from?.name || "Factory"} → {lane.to?.name || "Dealer"}
          </h1>
          <p className="text-sm text-slate-600">
            {route.via ? `Via ${route.via}` : "Factory-to-dealer lane"}
            {route.option ? ` · Route option ${route.option} of ${route.optionsCount || route.option}` : ""}
          </p>
        </div>
        <Link to={`${basePath}/${encodeURIComponent(laneId)}/edit`} state={{ clientName }} className={secondaryButton}>
          <Pencil className="size-4" />
          Edit
        </Link>
      </header>

      <dl className="grid grid-cols-2 gap-5 border-y border-slate-200 py-5 sm:grid-cols-3">
        <Stat icon={Crosshair} label="SAP distance">{formatSapKm(lane.sapKm)}</Stat>
        <Stat icon={Route} label="Road distance">{formatDistanceKm(route.distanceMeters)}</Stat>
        <Stat icon={Clock3} label="Estimated duration">{formatDuration(route.durationSeconds)}</Stat>
      </dl>

      <section>
        <h2 className="mb-3 text-base font-bold text-slate-900">Route</h2>
        {routes.length ? (
          <LaneRouteMap routes={routes} selectedIndex={0} from={from} to={to} height="h-[440px]" />
        ) : (
          <div className="py-14 text-center">
            <MapPin className="mx-auto size-7 text-slate-300" />
            <p className="mt-2 text-sm font-bold text-slate-900">No saved route</p>
            <p className="mt-1 text-xs text-slate-500">Edit this lane and calculate a route to save it.</p>
          </div>
        )}
      </section>
    </div>
  );
}
