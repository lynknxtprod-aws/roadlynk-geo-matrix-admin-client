import { useEffect, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { ArrowLeft, Check, Clock3, Factory, LoaderCircle, MapPin, Route, Truck } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { getClient } from "../clients/clients.api.js";
import { Button } from "../../components/ui/Button.jsx";
import { SearchableSelect } from "../../components/ui/SearchableSelect.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { LaneRouteMap } from "./components/LaneRouteMap.jsx";
import { createLane, getLane, updateLane } from "./lanes.api.js";
import { getClientLaneOptions } from "./lanes.data.js";
import { endpointCoordinates, formatDistanceKm, formatDuration, laneApiErrorMessage, laneToRouteSelection, toLaneRouteBody } from "./lanes.domain.js";
import { getTruckRouteAlternatives } from "./routing/routing.service.js";

const inputClass = "mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:bg-secondary";

function FormSkeleton() {
  return <div className="mx-auto max-w-4xl space-y-4" aria-busy="true"><div className="h-16 animate-pulse rounded-xl bg-secondary" /><div className="h-[30rem] animate-pulse rounded-xl bg-secondary" /></div>;
}

export function LaneFormPage({ editing = false }) {
  const { companyId, clientId, laneId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();
  const clientNameFromState = location.state?.clientName;
  const basePath = `/companies/${encodeURIComponent(companyId)}/distance-configurator/clients/${encodeURIComponent(clientId)}/lanes`;
  const [factoryId, setFactoryId] = useState("");
  const [dealerId, setDealerId] = useState("");
  const [sapKm, setSapKm] = useState("");
  const [routes, setRoutes] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [routeBusy, setRouteBusy] = useState(false);
  const [routeError, setRouteError] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [initializedLaneId, setInitializedLaneId] = useState(null);

  const { data: client, error: clientError } = useSWR(["client", companyId, clientId], ([, company, id]) => getClient(company, id));
  const { data: options, error: optionsError, isLoading: optionsLoading } = useSWR(["lane-options", companyId, clientId], ([, company, clientKey]) => getClientLaneOptions(company, clientKey));
  const { data: lane, error: laneError, isLoading: laneLoading, mutate: mutateLane } = useSWR(editing ? ["lane", companyId, laneId] : null, ([, company, id]) => getLane(company, id));

  const factories = options?.factories || [];
  const dealers = options?.dealers || [];
  const selectedFactory = factories.find((item) => item._id === factoryId);
  const selectedDealer = dealers.find((item) => item._id === dealerId);
  const from = endpointCoordinates(selectedFactory ? { location: selectedFactory.location } : null);
  const to = endpointCoordinates(selectedDealer ? { location: selectedDealer.location } : null);
  const selectedRoute = routes[selectedIndex] || null;
  const clientName = client?.clientName || lane?.clientName || clientNameFromState;

  useEffect(() => {
    if (!editing || !lane || initializedLaneId === lane._id) return;
    setFactoryId(String(lane.factoryId?._id || lane.factoryId || ""));
    setDealerId(String(lane.dealerId?._id || lane.dealerId || ""));
    setSapKm(String(lane.sapKm ?? ""));
    const savedRoute = laneToRouteSelection(lane.route);
    if (savedRoute) setRoutes([savedRoute]);
    setSelectedIndex(0);
    setInitializedLaneId(lane._id);
  }, [editing, lane, initializedLaneId]);

  const canCalculate = Boolean(from && to && factoryId && dealerId);

  const calculateRoutes = async () => {
    if (!from || !to) {
      setRouteError("Both the selected factory and dealer must have GPS coordinates.");
      return;
    }
    setRouteBusy(true);
    setRouteError("");
    setFormError("");
    try {
      const alternatives = await getTruckRouteAlternatives(from, to);
      setRoutes(alternatives);
      setSelectedIndex(0);
    } catch (error) {
      setRouteError(error?.message || "Unable to calculate truck routes.");
    } finally {
      setRouteBusy(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setFormError("");
    const sapValue = Number(sapKm);
    if (!factoryId || !dealerId) return setFormError("Select both a factory and a dealer.");
    if (!Number.isFinite(sapValue) || sapValue < 0.01 || sapValue > 9999.99 || !/^\d+(\.\d{1,2})?$/.test(sapKm.trim())) return setFormError("SAP distance must be between 0.01 and 9999.99 km, with at most 2 decimal places.");
    if (!selectedRoute) return setFormError("Calculate and select a truck route before saving.");

    const route = toLaneRouteBody(selectedRoute);
    const payload = editing ? { sapKm: sapValue, route } : { clientId, factoryId, dealerId, sapKm: sapValue, route };
    setBusy(true);
    try {
      const saved = editing ? await updateLane(companyId, laneId, payload) : await createLane(companyId, payload);
      await mutateCache((key) => Array.isArray(key) && key[0] === "lanes" && key[1] === companyId && key[2] === clientId, undefined, { revalidate: true });
      if (editing) await mutateLane(saved, { revalidate: false });
      toast.success(editing ? "Lane updated" : "Lane created");
      navigate(editing ? `${basePath}/${encodeURIComponent(laneId)}` : basePath, { state: { clientName } });
    } catch (error) {
      setFormError(laneApiErrorMessage(error));
      setBusy(false);
    }
  };

  if (editing && laneLoading) return <FormSkeleton />;
  if (editing && (laneError || !lane)) return <div className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-8 text-center"><p className="font-medium">Couldn't load lane details</p><p className="mt-2 text-sm text-destructive">{laneError?.message || "Lane not found."}</p><Button variant="secondary" className="mt-4" onClick={() => mutateLane()}>Try again</Button></div>;

  const savedFrom = lane?.from?.name;
  const savedTo = lane?.to?.name;
  const mapFrom = from || (lane?.from ? endpointCoordinates(lane.from) : null);
  const mapTo = to || (lane?.to ? endpointCoordinates(lane.to) : null);

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center gap-4 border-b border-border pb-4">
        <Link to={editing ? `${basePath}/${encodeURIComponent(laneId)}` : basePath} state={{ clientName }} aria-label="Back to lanes" className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-input bg-background shadow-sm hover:bg-secondary"><ArrowLeft className="size-4" /></Link>
        <div className="min-w-0"><h1 className="font-display text-2xl font-semibold tracking-tight">{editing ? "Edit lane" : "Create lane"}</h1><p className="mt-1 truncate text-sm text-muted-foreground">{clientName || "Selected client"} · Configure a factory-to-dealer route.</p></div>
      </div>

      <div className="space-y-7 rounded-xl border border-border/70 bg-card px-4 py-6 shadow-card sm:px-6">
        <section className="space-y-4">
          <div><h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">Lane endpoints</h2><p className="mt-1 text-xs text-muted-foreground">Choose one factory and one dealer belonging to this client.</p></div>
          {optionsLoading ? <div className="h-24 animate-pulse rounded-lg bg-secondary" /> : optionsError ? <p className="rounded-md border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">Couldn't load this client's factories and dealers: {optionsError.message}</p> : (
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <label className="flex min-w-0 flex-col gap-2 text-sm font-medium"><span className="flex min-h-5 items-center gap-2"><Factory className="size-4 shrink-0 text-muted-foreground" />Source factory</span><SearchableSelect value={factoryId} placeholder="Select factory" searchPlaceholder="Search factories…" emptyLabel="No factories match your search." options={factories.map((factory) => ({ value: factory._id, label: `${factory.factoryName}${factory.factoryCode ? ` (${factory.factoryCode})` : ""}` }))} onChange={(nextValue) => { setFactoryId(nextValue); setRoutes([]); setSelectedIndex(0); setRouteError(""); }} disabled={editing || optionsLoading} required />{editing && <span className="text-xs text-muted-foreground">Lane endpoints cannot be changed after creation.</span>}</label>
              <label className="flex min-w-0 flex-col gap-2 text-sm font-medium"><span className="flex min-h-5 items-center gap-2"><MapPin className="size-4 shrink-0 text-muted-foreground" />Destination dealer</span><SearchableSelect value={dealerId} placeholder="Select dealer" searchPlaceholder="Search dealers…" emptyLabel="No dealers match your search." options={dealers.map((dealer) => ({ value: dealer._id, label: `${dealer.dealerName}${dealer.dealerCode ? ` (${dealer.dealerCode})` : ""}` }))} onChange={(nextValue) => { setDealerId(nextValue); setRoutes([]); setSelectedIndex(0); setRouteError(""); }} disabled={editing || optionsLoading} required />{editing && <span className="text-xs text-muted-foreground">Lane endpoints cannot be changed after creation.</span>}</label>
            </div>
          )}
          {(selectedFactory || selectedDealer || (editing && lane)) && <div className="grid gap-3 rounded-lg border border-border bg-secondary/30 p-3 sm:grid-cols-2"><div><p className="text-xs text-muted-foreground">From</p><p className="mt-1 text-sm font-medium">{selectedFactory?.factoryName || savedFrom || "Select a factory"}</p><p className="mt-1 font-mono text-xs text-muted-foreground">{from ? `${from.lat.toFixed(6)}, ${from.lng.toFixed(6)}` : "Factory coordinates unavailable"}</p></div><div><p className="text-xs text-muted-foreground">To</p><p className="mt-1 text-sm font-medium">{selectedDealer?.dealerName || savedTo || "Select a dealer"}</p><p className="mt-1 font-mono text-xs text-muted-foreground">{to ? `${to.lat.toFixed(6)}, ${to.lng.toFixed(6)}` : "Dealer coordinates unavailable"}</p></div></div>}
          {factories.length === 0 || dealers.length === 0 ? <p className="text-xs text-muted-foreground">A lane requires at least one factory and one dealer. Add both under this client before creating a lane.</p> : null}
        </section>

        <section className="space-y-4 border-t border-border pt-6">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">Truck route</h2><p className="mt-1 text-xs text-muted-foreground">Valhalla calculates truck-compatible routes using OpenStreetMap road data.</p></div><Button type="button" variant="secondary" onClick={calculateRoutes} disabled={!canCalculate || routeBusy} loading={routeBusy}><Route />{routes.length ? "Recalculate routes" : "Calculate routes"}</Button></div>
          {!from || !to ? <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center"><Truck className="mx-auto size-7 text-muted-foreground/50" /><p className="mt-2 text-sm font-medium">GPS coordinates required</p><p className="mt-1 text-xs text-muted-foreground">Both the factory and dealer must have coordinates before route calculation.</p></div> : routes.length ? (
            <>
              <LaneRouteMap routes={routes} selectedIndex={selectedIndex} from={mapFrom} to={mapTo} />
              <div className="grid gap-3 md:grid-cols-3">{routes.map((route, index) => <button key={`${route.option}-${index}`} type="button" onClick={() => setSelectedIndex(index)} className={`rounded-xl border p-4 text-left transition ${selectedIndex === index ? "border-accent bg-accent/5 ring-1 ring-accent/20" : "border-border hover:border-accent/40"}`}><div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">Route {route.option || index + 1}</span>{selectedIndex === index && <Check className="size-4 text-accent" />}</div><p className="mt-3 font-display text-xl font-semibold tabular-nums">{formatDistanceKm(route.distanceMeters)}</p><p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><Clock3 className="size-3.5" />{formatDuration(route.durationSeconds)}</p><p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{route.via || "Road route alternative"}</p></button>)}</div>
            </>
          ) : <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center"><MapPin className="mx-auto size-7 text-muted-foreground/50" /><p className="mt-2 text-sm font-medium">No route calculated yet</p><p className="mt-1 text-xs text-muted-foreground">Calculate routes to preview alternatives and select the preferred truck route.</p></div>}
          {routeBusy && <p className="flex items-center gap-2 text-xs text-muted-foreground"><LoaderCircle className="size-3.5 animate-spin" />Requesting truck routes from Valhalla…</p>}
          {routeError && <p role="alert" className="rounded-md border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">{routeError}</p>}
        </section>

        <section className="space-y-3 border-t border-border pt-6">
          <div><h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">SAP distance</h2><p className="mt-1 text-xs text-muted-foreground">Enter the distance configured in SAP. This is stored separately from the calculated road distance.</p></div>
          <label className="block max-w-xs text-sm font-medium">SAP distance (km)<input className={inputClass} type="number" min="0.01" max="9999.99" step="0.01" inputMode="decimal" placeholder="e.g. 60.00" value={sapKm} onChange={(event) => setSapKm(event.target.value)} required /></label>
          {selectedRoute && <div className="grid gap-3 rounded-lg border border-border bg-secondary/30 p-3 sm:grid-cols-3"><div><p className="text-xs text-muted-foreground">SAP distance</p><p className="mt-1 text-sm font-semibold tabular-nums">{Number(sapKm || 0).toFixed(2)} km</p></div><div><p className="text-xs text-muted-foreground">Valhalla road distance</p><p className="mt-1 text-sm font-semibold tabular-nums">{formatDistanceKm(selectedRoute.distanceMeters)}</p></div><div><p className="text-xs text-muted-foreground">Estimated duration</p><p className="mt-1 text-sm font-semibold tabular-nums">{formatDuration(selectedRoute.durationSeconds)}</p></div></div>}
        </section>

        {formError && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">{formError}</div>}
        {clientError && <p className="text-xs text-muted-foreground">Client details could not be loaded: {clientError.message}</p>}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-5"><Button type="button" variant="secondary" onClick={() => navigate(editing ? `${basePath}/${encodeURIComponent(laneId)}` : basePath, { state: { clientName } })}>Cancel</Button><Button type="submit" loading={busy} disabled={optionsLoading || (editing && laneLoading)}>{editing ? "Save changes" : "Create lane"}</Button></div>
      </div>
    </form>
  );
}
