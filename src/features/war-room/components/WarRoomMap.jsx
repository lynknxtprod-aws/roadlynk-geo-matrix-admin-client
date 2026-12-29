import { useEffect, useMemo, useState } from "react";
import { AdvancedMarker, Map, useMap } from "@vis.gl/react-google-maps";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Clock,
  ExternalLink,
  Factory,
  FileText,
  Gauge,
  MapPin,
  Phone,
  Route,
  Ruler,
  Truck,
  User,
  X,
} from "lucide-react";

import { GoogleMapsProvider, GOOGLE_MAPS_MAP_ID } from "@/shared/lib/maps/GoogleMapsProvider.jsx";
import { fitMapToPoints, focusMapOn, toLatLng } from "@/shared/lib/maps/mapGeometry.js";
import { formatWarRoomNumber, formatWarRoomTime } from "../war-room.domain.js";

const INDIA_CENTER = { lat: 20.5937, lng: 78.9629 };
const MAP_HEIGHT = "h-[480px] sm:h-[600px] xl:h-[calc(100vh-17rem)] xl:min-h-[560px]";


// Same colours as the queue cards: blue to dealer, green to factory, red over the limit.
const GROUPS = {
  dealer: {
    label: "To Dealer",
    dot: "bg-blue-600",
    ring: "ring-blue-600/30",
    chip: "bg-blue-50 text-blue-700 ring-blue-200",
    icon: ArrowRight,
  },
  factory: {
    label: "To Factory",
    dot: "bg-green-600",
    ring: "ring-green-600/30",
    chip: "bg-green-50 text-green-700 ring-green-200",
    icon: ArrowLeft,
  },
  over: {
    label: "Over limit",
    dot: "bg-red-600",
    ring: "ring-red-600/30",
    chip: "bg-red-50 text-red-700 ring-red-200",
    icon: null,
  },
};
const GROUP_ORDER = ["dealer", "factory", "over"];

/** Which colour a truck gets: over the limit wins over its queue. */
export function warRoomMapGroup(truck) {
  if (truck.queue === "dealer" && truck.remainingKm !== null && truck.remainingKm < 0) return "over";
  return truck.queue;
}

function timeAgo(value, now) {
  const time = value ? new Date(value).getTime() : NaN;
  if (!Number.isFinite(time)) return "No GPS time";
  const minutes = Math.max(0, Math.round((now - time) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} h ${minutes % 60} min ago` : `${Math.floor(hours / 24)} d ago`;
}

/** Refits when trucks join or leave the map, not on every position update. */
function FitMapToTrucks({ points, keysSignature }) {
  const map = useMap();
  useEffect(() => {
    fitMapToPoints(map, points, { padding: 64, maxZoom: 12, singleZoom: 12 });
  }, [map, keysSignature]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Brings the selected truck into view when it is picked. */
function FocusSelected({ position, selectedId }) {
  const map = useMap();
  useEffect(() => {
    if (map && position && !map.getBounds()?.contains(position)) focusMapOn(map, position, 9);
  }, [map, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function TruckMarker({ group, selected }) {
  const style = GROUPS[group];
  const Icon = style.icon;
  return (
    <span className="relative grid place-items-center">
      {group === "over" && (
        <span className="absolute inset-0 animate-ping rounded-full bg-red-500/50" aria-hidden="true" />
      )}
      <span
        className={`relative grid place-items-center rounded-full border-2 border-white text-white shadow-md transition-transform ${style.dot} ${
          selected ? `size-10 ring-4 ${style.ring}` : "size-[30px]"
        }`}
      >
        {Icon ? (
          <Icon className={selected ? "size-5" : "size-4"} strokeWidth={2.75} />
        ) : (
          <span className={`font-black leading-none ${selected ? "text-lg" : "text-base"}`}>!</span>
        )}
      </span>
    </span>
  );
}

function Legend({ counts, hidden, onToggle, located, total }) {
  return (
    <div className="absolute left-3 top-3 z-10 w-56 rounded-[6px] border border-slate-200 bg-white/95 p-2 text-xs shadow-md backdrop-blur">
      <p className="px-2 pb-1.5 pt-1 font-semibold text-slate-700">
        {located} of {total} trucks on map
      </p>
      <ul className="space-y-0.5">
        {GROUP_ORDER.map((key) => {
          const group = GROUPS[key];
          const Icon = group.icon;
          const off = hidden.has(key);
          return (
            <li key={key}>
              <button
                type="button"
                aria-pressed={!off}
                onClick={() => onToggle(key)}
                title={off ? `Show ${group.label} trucks` : `Hide ${group.label} trucks`}
                className={`flex w-full items-center gap-2 rounded-[5px] px-2 py-1.5 text-left transition hover:bg-slate-100 ${
                  off ? "text-slate-400" : "text-slate-700"
                }`}
              >
                <span
                  className={`grid size-5 shrink-0 place-items-center rounded-full text-white ${group.dot} ${off ? "opacity-30" : ""}`}
                >
                  {Icon ? <Icon className="size-3" strokeWidth={3} /> : <span className="text-[11px] font-black">!</span>}
                </span>
                <span className={`flex-1 ${off ? "line-through" : ""}`}>{group.label}</span>
                <span className="font-semibold tabular-nums">{counts[key]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Row({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-slate-400" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <div className="mt-0.5 text-sm text-slate-900">{children}</div>
      </div>
    </div>
  );
}

const km = (value) => (Number.isFinite(value) ? `${formatWarRoomNumber(value)} km` : "—");

function TruckSidebar({ truck, open, now, onClose, onOpenTrip }) {
  // Keep the last truck while the panel slides out.
  const [shownTruck, setShownTruck] = useState(truck);
  useEffect(() => {
    if (truck) setShownTruck(truck);
  }, [truck]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const item = truck ?? shownTruck;
  const group = item ? GROUPS[warRoomMapGroup(item)] : null;
  const outbound = item?.queue === "dealer";
  const over = item && warRoomMapGroup(item) === "over";
  const canOpen = Boolean(item?.tripId);

  return (
    <aside
      aria-label={item ? `Truck ${item.truckNumber}` : "Truck details"}
      aria-hidden={!open}
      className={`absolute inset-y-0 right-0 z-20 flex w-full max-w-sm flex-col border-l border-slate-200 bg-white shadow-2xl transition-transform duration-[260ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
        open ? "translate-x-0" : "pointer-events-none translate-x-full"
      }`}
    >
      {item && (
        <>
          <header className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
            <div className="min-w-0">
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${group.chip}`}>
                {outbound ? "To Dealer" : "To Factory"}
                {over && " · Over limit"}
              </span>
              <h2 className="mt-1.5 flex items-center gap-2 font-mono text-lg font-extrabold text-slate-900">
                <Truck className="size-5 text-slate-500" />
                {item.truckNumber}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-[6px] p-2 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
              aria-label="Close truck details"
            >
              <X className="size-5" />
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-2">
            {/* The number this truck is ranked by, same as on its card. */}
            <div
              className={`my-3 rounded-[6px] px-4 py-3 ring-1 ${
                over ? "bg-red-50 ring-red-200" : "bg-green-50 ring-green-200"
              }`}
            >
              <p className={`text-xs font-medium ${over ? "text-red-700" : "text-green-700"}`}>
                {outbound ? (over ? "Over the permitted distance by" : "Distance margin left") : "Distance left to factory"}
              </p>
              <p className={`font-display text-2xl font-bold tabular-nums ${over ? "text-red-700" : "text-green-700"}`}>
                {km(outbound ? (item.remainingKm === null ? null : Math.abs(item.remainingKm)) : item.factoryScoreKm)}
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              <Row icon={Route} label="Route">
                <span className="flex flex-wrap items-center gap-1.5">
                  {outbound ? <Factory className="size-3.5 text-slate-400" /> : <MapPin className="size-3.5 text-slate-400" />}
                  {outbound ? item.factoryName : item.dealerName || "Dealer unavailable"}
                  <ArrowRight className="size-3.5 text-slate-400" />
                  <span className="font-semibold">
                    {outbound ? item.dealerName || "Dealer unavailable" : item.returnFactoryName || item.factoryName}
                  </span>
                </span>
              </Row>
              <Row icon={Ruler} label="Distance">
                <span className="tabular-nums">
                  {km(item.tripDistanceKm)} travelled
                  <span className="text-slate-400"> / </span>
                  {km(item.permittedDistanceKm)} permitted
                </span>
              </Row>
              <Row icon={User} label="Driver">
                {item.driverName || "No driver"}
                {item.driverMobile && (
                  <a
                    href={`tel:${item.driverMobile}`}
                    className="mt-0.5 flex items-center gap-1 font-mono text-xs text-blue-700 hover:underline"
                  >
                    <Phone className="size-3" />
                    {item.driverMobile}
                  </a>
                )}
              </Row>
              <Row icon={FileText} label="Delivery challan">
                <span className="font-mono">{item.dcNumber || "No DC"}</span>
              </Row>
              <Row icon={Gauge} label="Speed">
                {Number.isFinite(item.speed) ? `${formatWarRoomNumber(item.speed, 0)} km/h` : "—"}
              </Row>
              <Row icon={Clock} label="Last GPS">
                <span>{timeAgo(item.locationTime, now)}</span>
                <span className="block text-xs text-slate-500">{formatWarRoomTime(item.locationTime)}</span>
              </Row>
              {item.company && item.company !== "—" && (
                <Row icon={Building2} label="Company">
                  {item.company}
                </Row>
              )}
            </div>
            {!truck && (
              <p className="my-3 rounded-[6px] bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
                This truck has left the War Room (trip closed or filtered out).
              </p>
            )}
          </div>

          <footer className="border-t border-slate-200 bg-slate-50 px-5 py-4">
            <button
              type="button"
              disabled={!canOpen}
              onClick={() => onOpenTrip(item)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Open full trip details
              <ExternalLink className="size-4" />
            </button>
          </footer>
        </>
      )}
    </aside>
  );
}

/**
 * Live map of every War Room truck. `trucks` are the queue rows from
 * splitWarRoomTrucks, each with `queue: "dealer" | "factory"`.
 */
export function WarRoomMap({ trucks, onOpenTrip }) {
  const [selectedId, setSelectedId] = useState(null);
  const [hidden, setHidden] = useState(() => new Set());
  const [now, setNow] = useState(() => Date.now());

  // Keep "x min ago" current even when no new data arrives.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => setNow(Date.now()), [trucks]);

  const located = useMemo(
    () =>
      trucks
        .map((truck) => ({
          truck,
          group: warRoomMapGroup(truck),
          position: toLatLng({ lat: truck.latitude, lng: truck.longitude }),
        }))
        .filter(({ position }) => position),
    [trucks],
  );

  const counts = useMemo(() => {
    const result = { dealer: 0, factory: 0, over: 0 };
    for (const { group } of located) result[group] += 1;
    return result;
  }, [located]);

  // Fit to every located truck, so hiding a group does not move the map.
  const points = useMemo(() => located.map(({ position }) => position), [located]);
  const keysSignature = useMemo(
    () => located.map(({ truck }) => truck.id).sort().join("|"),
    [located],
  );

  const selectedTruck = trucks.find((truck) => truck.id === selectedId) ?? null;
  const selectedPosition = located.find(({ truck }) => truck.id === selectedId)?.position ?? null;
  const toggleGroup = (key) =>
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className={`relative overflow-hidden rounded-[5px] border border-slate-200 bg-slate-100 shadow-sm ${MAP_HEIGHT}`}>
      <GoogleMapsProvider fallbackClassName="h-full">
        <Map
          className="h-full w-full"
          mapId={GOOGLE_MAPS_MAP_ID}
          defaultCenter={INDIA_CENTER}
          defaultZoom={5}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          clickableIcons={false}
          onClick={() => setSelectedId(null)}
        >
          <FitMapToTrucks points={points} keysSignature={keysSignature} />
          <FocusSelected position={selectedPosition} selectedId={selectedId} />

          {located
            .filter(({ group }) => !hidden.has(group))
            .map(({ truck, group, position }) => {
              const selected = truck.id === selectedId;
              return (
                <AdvancedMarker
                  key={truck.id}
                  position={position}
                  title={`${truck.truckNumber} · ${GROUPS[group].label}`}
                  zIndex={selected ? 1000 : group === "over" ? 500 : undefined}
                  onClick={() => setSelectedId(truck.id)}
                >
                  <TruckMarker group={group} selected={selected} />
                </AdvancedMarker>
              );
            })}
        </Map>
      </GoogleMapsProvider>

      <Legend
        counts={counts}
        hidden={hidden}
        onToggle={toggleGroup}
        located={located.length}
        total={trucks.length}
      />

      <TruckSidebar
        truck={selectedTruck}
        open={Boolean(selectedId)}
        now={now}
        onClose={() => setSelectedId(null)}
        onOpenTrip={onOpenTrip}
      />
    </div>
  );
}
