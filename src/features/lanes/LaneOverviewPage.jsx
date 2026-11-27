import useSWR from "swr";
import { ArrowLeft, Clock3, Crosshair, Factory, MapPin, Pencil, Route, Store } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Button } from "../../components/ui/Button.jsx";
import { getLane } from "./lanes.api.js";
import { endpointCoordinates, formatDistanceKm, formatDuration, formatSapKm, laneRoutePoints } from "./lanes.domain.js";
import { LaneRouteMap } from "./components/LaneRouteMap.jsx";

function Detail({ icon: Icon, label, children }) {
  return <div className="flex min-w-0 items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground"><Icon className="size-4" /></span><div className="min-w-0"><dt className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words text-sm">{children}</dd></div></div>;
}

export function LaneOverviewPage() {
  const { companyId, clientId, laneId } = useParams();
  const location = useLocation();
  const clientNameFromState = location.state?.clientName;
  const basePath = `/companies/${encodeURIComponent(companyId)}/distance-configurator/clients/${encodeURIComponent(clientId)}/lanes`;
  const { data: lane, error, isLoading, mutate } = useSWR(["lane", companyId, laneId], ([, company, id]) => getLane(company, id));

  if (isLoading) return <div className="mx-auto max-w-5xl space-y-4" aria-busy="true"><div className="h-40 animate-pulse rounded-2xl bg-secondary" /><div className="h-80 animate-pulse rounded-2xl bg-secondary" /></div>;
  if (error || !lane) return <div className="mx-auto max-w-lg rounded-xl border border-border/70 bg-card px-6 py-14 text-center shadow-card"><p className="font-medium">{error ? "Couldn't load this lane" : "Lane not found"}</p><p className="mt-1 text-sm text-muted-foreground">{error?.message || "It may have been removed, or the link is incorrect."}</p><div className="mt-5 flex justify-center gap-3">{error && <Button variant="secondary" onClick={() => mutate()}>Try again</Button>}<Link to={basePath} state={{ clientName: clientNameFromState }} className="inline-flex h-9 items-center px-3 text-sm font-medium text-accent hover:underline">Back to lanes</Link></div></div>;

  const from = endpointCoordinates(lane.from);
  const to = endpointCoordinates(lane.to);
  const points = laneRoutePoints(lane.route);
  const routes = points.length >= 2 ? [{ points }] : [];
  const clientName = lane.clientName || clientNameFromState;
  const routeAvailable = routes.length > 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3"><Link to={basePath} state={{ clientName }} aria-label="Back to lanes" className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-input bg-card shadow-sm transition hover:bg-secondary"><ArrowLeft className="size-4" /></Link><div className="min-w-0"><p className="text-xs font-medium text-muted-foreground">{clientName || "Client"} <span className="px-1">/</span> Lane overview</p><h1 className="truncate font-display text-2xl font-semibold tracking-tight">{lane.from?.name || "Factory"} → {lane.to?.name || "Dealer"}</h1></div></div>
        <Link to={`${basePath}/${encodeURIComponent(laneId)}/edit`} state={{ clientName }} className="inline-flex h-10 items-center gap-2 rounded-xl border border-input bg-card px-4 text-sm font-medium shadow-sm transition hover:bg-secondary"><Pencil className="size-4" />Edit lane</Link>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
        <div className="flex flex-wrap items-center gap-4 border-b border-border/70 p-5 sm:p-6"><span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-accent/10 text-accent"><Route className="size-6" /></span><div className="min-w-0 flex-1"><h2 className="font-display text-xl font-semibold">Configured lane</h2><p className="mt-1 text-sm text-muted-foreground">{lane.from?.name || "Factory"} to {lane.to?.name || "Dealer"}</p></div><span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700"><span className="size-1.5 rounded-full bg-emerald-500" />Configured</span></div>
        <dl className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
          <Detail icon={Store} label="Client">{clientName || "—"}</Detail>
          <Detail icon={Factory} label="Source factory">{lane.from?.name || "—"}</Detail>
          <Detail icon={MapPin} label="Destination dealer">{lane.to?.name || "—"}</Detail>
          <Detail icon={Crosshair} label="SAP distance"><span className="font-semibold tabular-nums">{formatSapKm(lane.sapKm)}</span></Detail>
          <Detail icon={Route} label="Road distance"><span className="font-semibold tabular-nums">{formatDistanceKm(lane.route?.distanceMeters)}</span></Detail>
          <Detail icon={Clock3} label="Estimated duration"><span className="font-semibold tabular-nums">{formatDuration(lane.route?.durationSeconds)}</span></Detail>
          <Detail icon={Route} label="Selected route option">{lane.route?.option ? `Option ${lane.route.option} of ${lane.route.optionsCount || lane.route.option}` : "—"}</Detail>
          <Detail icon={MapPin} label="Via roads">{lane.route?.via || "Not provided"}</Detail>
        </dl>
      </section>

      <section className="space-y-3"><div><p className="eyebrow text-accent">Road network</p><h2 className="mt-1 font-display text-xl font-semibold">Configured route</h2><p className="mt-1 text-sm text-muted-foreground">The saved road geometry between the selected factory and dealer.</p></div>{routeAvailable ? <LaneRouteMap routes={routes} selectedIndex={0} from={from} to={to} height="h-[440px]" /> : <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center"><MapPin className="mx-auto size-7 text-muted-foreground/50" /><p className="mt-2 text-sm font-medium">Route geometry unavailable</p><p className="mt-1 text-xs text-muted-foreground">Edit this lane and calculate a route to save its map geometry.</p></div>}</section>
    </div>
  );
}
