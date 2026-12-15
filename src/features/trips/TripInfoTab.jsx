import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  FileText,
  ImageIcon,
  Navigation,
  PackageOpen,
  Route,
  UserRound,
} from "lucide-react";

import { readUnloadingRecords } from "./unloadingRecords.js";
import { DetailRow, formatDate, formatDistance, formatDuration, formatStatus } from "./tripDetailsUi.jsx";

// A live position older than this is shown as stale.
const STALE_AFTER_MS = 10 * 60 * 1000;
const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

const filled = (value) => value != null && value !== "" && value !== "—";

function ageLabel(ms) {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 48 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}

function compass(heading) {
  const degrees = ((Number(heading) % 360) + 360) % 360;
  return COMPASS[Math.round(degrees / 45) % 8];
}

/** Re-renders every 30 s, so "5m ago" and the stale badge stay current. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

const BADGE_TONE = {
  green: "border-emerald-200 bg-emerald-50 text-emerald-700",
  amber: "border-amber-200 bg-amber-50 text-amber-700",
  red: "border-red-200 bg-red-50 text-red-700",
  grey: "border-border bg-secondary text-muted-foreground",
};

function Badge({ tone = "grey", icon: Icon, children }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${BADGE_TONE[tone]}`}>
      {Icon && <Icon className="size-3.5" />}
      {children}
    </span>
  );
}

function Metric({ label, value, detail, tone }) {
  return (
    <div className="bg-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={`mt-2 font-display text-2xl font-semibold tabular-nums ${tone === "red" ? "text-red-600" : ""}`}>{value ?? "—"}</p>
      {detail && (
        <p className={`mt-1 text-xs ${tone === "red" ? "text-red-600" : tone === "green" ? "text-emerald-600" : "text-muted-foreground"}`}>
          {detail}
        </p>
      )}
    </div>
  );
}

/** One collapsible row of the Trip sections list. */
function Section({ icon: Icon, title, badge, summary, open, onToggle, children }) {
  return (
    <section className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-secondary/40"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-semibold">{title}</span>
            {badge}
          </span>
          <span className="mt-0.5 block truncate text-sm text-muted-foreground">{summary}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground">
          Details
          <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      {open && <div className="border-t border-border/70 px-5 pb-4 pt-1">{children}</div>}
    </section>
  );
}

function UnloadingList({ records }) {
  if (!records.length) {
    return <p className="pt-3 text-xs text-muted-foreground">No unloading recorded yet. Entries appear here as they are submitted.</p>;
  }
  return (
    <ol className="divide-y divide-border/70">
      {records.map((record, index) => (
        <li key={record.key} className="flex items-center gap-3 py-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-amber-500 text-[11px] font-bold text-white">{index + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold tabular-nums">{record.bagsUnloaded.toLocaleString("en-IN")} bags</p>
            <p className="text-xs text-muted-foreground">{formatDate(record.at)}</p>
            {record.position && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${record.position.lat},${record.position.lng}`}
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-accent"
                title="Open in Google Maps"
              >
                {record.position.lat.toFixed(5)}, {record.position.lng.toFixed(5)}
                <ExternalLink className="size-3" />
              </a>
            )}
          </div>
          {record.imageUrl ? (
            <a
              href={record.imageUrl}
              target="_blank"
              rel="noreferrer"
              className="relative block size-12 shrink-0 overflow-hidden rounded-md border border-border bg-secondary"
              title="Open the unloading photo"
            >
              <ImageIcon className="absolute inset-0 m-auto size-4 text-muted-foreground" />
              <img
                src={record.imageUrl}
                alt={`Unloading ${index + 1} proof`}
                loading="lazy"
                className="relative z-10 size-full object-cover"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            </a>
          ) : (
            <span className="shrink-0 text-[11px] text-muted-foreground">No photo</span>
          )}
        </li>
      ))}
    </ol>
  );
}

const CLEARANCE_TONE = { cleared: "green", threshold_exceeded: "red", pending: "amber" };
const ROUTE_TONE = { on_route: "green", deviated: "red", off_route: "red" };

/**
 * Trip info tab: a summary header, the key distances, then collapsible sections
 * (live position, trip and route, truck and driver, dealer arrival, unloading).
 */
export function TripInfoTab({ trip, currentLocation, isLive }) {
  const now = useNow();
  const route = trip.approvedRoute;
  const snapshot = trip.dc?.snapshot;
  const driver = trip.driver || snapshot?.driver;
  const factoryName = trip.factory?.factoryName || snapshot?.factory?.factoryName;
  const dealerName = trip.dealer?.dealerName || route?.to?.name || snapshot?.dealer?.dealerName;
  const clientName = snapshot?.client?.clientName || trip.client?.clientName;

  // Distances (same formulas as before).
  const permittedKm = Number(trip.permittedKm);
  const hasPermitted = trip.permittedKm != null && Number.isFinite(permittedKm);
  const tripMeters = Number(trip.distanceTravelledMeters);
  const hasTripDistance = trip.distanceTravelledMeters != null && Number.isFinite(tripMeters);
  const durationSeconds = trip.startedAt
    ? ((trip.closedAt ? new Date(trip.closedAt).getTime() : now) - new Date(trip.startedAt).getTime()) / 1000
    : null;
  const extraMeters = hasPermitted && hasTripDistance ? Math.max(0, tripMeters - permittedKm * 2 * 1000) : null;
  const sapKm = Number(trip.sapKm ?? route?.sapKm ?? snapshot?.distance?.sapKm);

  // Live position.
  const recordedAt = currentLocation?.recordedAt ? new Date(currentLocation.recordedAt).getTime() : null;
  const ageMs = recordedAt && Number.isFinite(recordedAt) ? Math.max(0, now - recordedAt) : null;
  const stale = ageMs != null && ageMs > STALE_AFTER_MS;

  // Section fields.
  const routeRows = [
    ["Client", clientName],
    ["Factory", factoryName],
    ["Dealer", dealerName],
    ["DC number", trip.dc?.dcNumber || trip.dcNumber],
    ["Started at", trip.startedAt && formatDate(trip.startedAt)],
    ["Closed at", trip.closedAt && formatDate(trip.closedAt)],
    ["Closed at factory", trip.closedAtFactory?.factoryName],
  ];
  const driverRows = [
    ["Truck number", trip.truck?.truckNumber],
    ["Driver name", driver?.driverName],
    ["Mobile number", driver?.mobileNumber],
    ["Licence number", driver?.licenceNumber || snapshot?.driver?.licenceNumber],
  ];
  const countFilled = (rows) => rows.filter(([, value]) => filled(value)).length;

  const records = readUnloadingRecords(trip);
  const unloaded = records.reduce((total, record) => total + record.bagsUnloaded, 0);
  const remaining = trip.bagCount != null && Number.isFinite(Number(trip.bagCount)) ? Number(trip.bagCount) : null;

  const sections = [
    isLive && "live",
    "route",
    "deviation",
    "driver",
    "dealer",
    "unloading",
  ].filter(Boolean);
  const [openSections, setOpenSections] = useState(() => new Set());
  const allOpen = sections.every((key) => openSections.has(key));
  const toggle = (key) =>
    setOpenSections((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="space-y-5">
      {/* Summary */}
      <header className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-border/70 bg-card px-5 py-4 shadow-sm">
        <h2 className="font-display text-2xl font-bold tracking-tight">{trip.truck?.truckNumber || "Truck"}</h2>
        {isLive ? (
          <Badge tone="green">
            <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
            In progress
          </Badge>
        ) : (
          <Badge>Completed</Badge>
        )}
        <span className="hidden h-6 w-px bg-border sm:block" />
        <p className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-medium">
          <span className="size-2 rounded-full bg-slate-400" />
          {factoryName || <span className="italic text-muted-foreground">Unknown factory</span>}
          <ArrowRight className="size-4 text-muted-foreground" />
          {dealerName || <span className="italic text-muted-foreground">Unassigned dealer</span>}
        </p>
      </header>

      {/* Distances and duration */}
      <div className="grid gap-px overflow-hidden rounded-xl border border-border/70 bg-border/70 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        <Metric label="Trip distance" value={formatDistance(trip.distanceTravelledMeters)} detail="GPS odometer" />
        <Metric
          label="Trip duration"
          value={formatDuration(durationSeconds)}
          detail={trip.closedAt ? "Completed" : "In progress"}
          tone={trip.closedAt ? undefined : "green"}
        />
        <Metric label="SAP distance" value={formatDistance(sapKm * 1000)} detail="Planned route" />
        <Metric
          label="Permitted distance"
          value={hasPermitted ? formatDistance(permittedKm * 1000) : "—"}
          detail="Allowed buffer"
        />
        <Metric
          label="Extra distance"
          value={formatDistance(extraMeters)}
          detail={extraMeters == null ? "Not available yet" : extraMeters > 0 ? "Over the permitted distance" : "Within threshold"}
          tone={extraMeters > 0 ? "red" : undefined}
        />
        <div className="hidden bg-card sm:block" aria-hidden="true" />
      </div>

      {/* Sections */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
          Trip sections <span className="font-normal normal-case tracking-normal">· Click any row to see its details</span>
        </p>
        <button
          type="button"
          onClick={() => setOpenSections(allOpen ? new Set() : new Set(sections))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:bg-secondary"
        >
          {allOpen ? <ChevronsDownUp className="size-4" /> : <ChevronsUpDown className="size-4" />}
          {allOpen ? "Collapse all" : "Expand all"}
        </button>
      </div>

      <div className="space-y-3">
        {isLive && (
          <Section
            icon={Navigation}
            title="Live position & telemetry"
            badge={
              !currentLocation ? (
                <Badge>Waiting</Badge>
              ) : stale ? (
                <Badge tone="amber" icon={AlertTriangle}>
                  {ageLabel(ageMs)} · Stale
                </Badge>
              ) : (
                <Badge tone="green">Live</Badge>
              )
            }
            summary={
              currentLocation
                ? `${Number(currentLocation.speedKmph || 0).toFixed(1)} km/h · ${Number(currentLocation.heading || 0).toFixed(0)}° (${compass(currentLocation.heading)}) · Updated ${formatDate(currentLocation.recordedAt)}`
                : "Waiting for the truck's live position…"
            }
            open={openSections.has("live")}
            onToggle={() => toggle("live")}
          >
            {currentLocation ? (
              <dl>
                <DetailRow label="Recorded at" value={formatDate(currentLocation.recordedAt)} />
                <DetailRow label="Received at" value={formatDate(currentLocation.receivedAt)} />
                <DetailRow label="Speed" value={`${Number(currentLocation.speedKmph || 0).toFixed(1)} km/h`} />
                <DetailRow label="Heading" value={`${Number(currentLocation.heading || 0).toFixed(0)}° (${compass(currentLocation.heading)})`} />
                <DetailRow
                  label="Coordinates"
                  value={`${Number(currentLocation.lat).toFixed(6)}, ${Number(currentLocation.lng).toFixed(6)}`}
                />
              </dl>
            ) : (
              <p className="pt-3 text-xs text-muted-foreground">No live position received yet.</p>
            )}
          </Section>
        )}

        <Section
          icon={FileText}
          title="Trip & route details"
          badge={<Badge>{countFilled(routeRows)} / {routeRows.length} filled</Badge>}
          summary={`${factoryName || "Factory unknown"} · Started ${formatDate(trip.startedAt)}`}
          open={openSections.has("route")}
          onToggle={() => toggle("route")}
        >
          <dl>
            {routeRows.map(([label, value]) => (
              <DetailRow key={label} label={label} value={value} />
            ))}
          </dl>
        </Section>

        <Section
          icon={Route}
          title="Route deviation"
          badge={
            <Badge tone={ROUTE_TONE[trip.routeStatus] ?? (trip.deviationCount > 0 ? "amber" : "grey")}>
              {formatStatus(trip.routeStatus)}
            </Badge>
          }
          summary={`${trip.deviationCount ?? 0} ${trip.deviationCount === 1 ? "deviation" : "deviations"}${trip.lastDeviationAt ? ` · Last ${formatDate(trip.lastDeviationAt)}` : ""}`}
          open={openSections.has("deviation")}
          onToggle={() => toggle("deviation")}
        >
          <dl>
            <DetailRow label="Route status" value={formatStatus(trip.routeStatus)} />
            <DetailRow label="Deviation count" value={trip.deviationCount ?? 0} />
            <DetailRow label="Last deviation" value={formatDate(trip.lastDeviationAt)} />
          </dl>
        </Section>

        <Section
          icon={UserRound}
          title="Truck & driver"
          badge={<Badge>{countFilled(driverRows)} / {driverRows.length} filled</Badge>}
          summary={`${trip.truck?.truckNumber || "Truck"} · ${driver?.driverName || "Driver unassigned"}`}
          open={openSections.has("driver")}
          onToggle={() => toggle("driver")}
        >
          <dl>
            {driverRows.map(([label, value]) => (
              <DetailRow key={label} label={label} value={value} />
            ))}
          </dl>
        </Section>

        <Section
          icon={CheckCircle2}
          title="Dealer arrival & bag clearance"
          badge={<Badge tone={CLEARANCE_TONE[trip.clearanceStatus] ?? "grey"}>{formatStatus(trip.clearanceStatus)}</Badge>}
          summary={[
            trip.enteredDealerAt ? `Entered dealer ${formatDate(trip.enteredDealerAt)}` : "Not at the dealer yet",
            remaining != null && `${remaining.toLocaleString("en-IN")} bags remaining`,
          ]
            .filter(Boolean)
            .join(" · ")}
          open={openSections.has("dealer")}
          onToggle={() => toggle("dealer")}
        >
          <dl>
            <DetailRow label="Dealer entry time" value={formatDate(trip.enteredDealerAt)} />
            <DetailRow label="Clearance status" value={formatStatus(trip.clearanceStatus)} />
            <DetailRow label="Bags remaining" value={remaining?.toLocaleString("en-IN")} />
            <DetailRow label="Last bag count at" value={formatDate(trip.bagCountSubmittedAt)} />
          </dl>
        </Section>

        <Section
          icon={PackageOpen}
          title="Unloading records"
          badge={<Badge tone={records.length ? "amber" : "grey"}>{records.length} {records.length === 1 ? "record" : "records"}</Badge>}
          summary={`${unloaded.toLocaleString("en-IN")} bags unloaded${remaining != null ? ` · ${remaining.toLocaleString("en-IN")} remaining` : ""}`}
          open={openSections.has("unloading")}
          onToggle={() => toggle("unloading")}
        >
          <UnloadingList records={records} />
        </Section>
      </div>
    </div>
  );
}
