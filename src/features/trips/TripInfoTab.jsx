import {
  Activity,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  Gauge,
  ImageIcon,
  PackageOpen,
  Route,
  UserRound,
} from "lucide-react";

import { TripMilestones } from "./TripMilestones.jsx";
import { readUnloadingRecords } from "./unloadingRecords.js";
import { DetailRow, formatDate, formatDistance, formatDuration, formatStatus } from "./tripDetailsUi.jsx";

function InfoCard({ label, value, detail, icon: Icon, highlight = false }) {
  return (
    <div
      className={`rounded-xl border p-4 shadow-sm ${
        highlight ? "border-accent/40 bg-accent/5 ring-1 ring-accent/20" : "border-border/70 bg-card"
      }`}
    >
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        {Icon && <Icon className="size-3.5" />}
        {label}
      </div>
      <p className="mt-2 break-words font-display text-lg font-semibold tabular-nums">{value ?? "—"}</p>
      {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

function Section({ icon: Icon, title, children, className = "" }) {
  return (
    <section className={`rounded-xl border border-border/70 bg-card p-5 shadow-sm ${className}`}>
      <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold">
        {Icon && <Icon className="size-4 text-accent" />}
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Each unloading the driver submitted: bags, time, where, and the proof photo. */
function UnloadingRecords({ trip }) {
  const records = readUnloadingRecords(trip);
  const unloaded = records.reduce((total, record) => total + record.bagsUnloaded, 0);
  const remaining = Number(trip.bagCount);
  const hasRemaining = trip.bagCount != null && Number.isFinite(remaining);

  return (
    <Section
      icon={PackageOpen}
      className="md:col-span-2 xl:col-span-3"
      title={
        <>
          Unloading records
          {records.length > 0 && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold tabular-nums text-muted-foreground">
              {records.length}
            </span>
          )}
          <span className="ml-auto text-xs font-normal text-muted-foreground">
            {unloaded.toLocaleString("en-IN")} bags unloaded
            {hasRemaining && ` · ${remaining.toLocaleString("en-IN")} remaining`}
          </span>
        </>
      }
    >
      {records.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No unloading recorded yet. Entries appear here as they are submitted.
        </p>
      ) : (
        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {records.map((record, index) => (
            <li key={record.key} className="flex items-center gap-3 rounded-lg border border-border/70 p-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-amber-500 text-[11px] font-bold text-white">
                {index + 1}
              </span>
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
                  className="relative block size-14 shrink-0 overflow-hidden rounded-md border border-border bg-secondary"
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
      )}
    </Section>
  );
}

/** Trip info tab: key figures as cards, then the trip's details grouped in cards. */
export function TripInfoTab({ trip, currentLocation, isLive }) {
  const route = trip.approvedRoute;
  const driver = trip.driver || trip.dc?.snapshot?.driver;
  const snapshot = trip.dc?.snapshot;
  const permittedKm = Number(trip.permittedKm);
  const hasPermittedDistance = trip.permittedKm != null && Number.isFinite(permittedKm);
  const tripDistanceMeters = Number(trip.distanceTravelledMeters);
  const hasTripDistance = trip.distanceTravelledMeters != null && Number.isFinite(tripDistanceMeters);
  const tripDurationSeconds = trip.startedAt
    ? ((trip.closedAt ? new Date(trip.closedAt) : new Date()).getTime() - new Date(trip.startedAt).getTime()) / 1000
    : null;
  const extraDistanceMeters =
    hasPermittedDistance && hasTripDistance ? Math.max(0, tripDistanceMeters - permittedKm * 2 * 1000) : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InfoCard label="Client" value={snapshot?.client?.clientName || trip.client?.clientName} />
        <InfoCard label="Factory" value={trip.factory?.factoryName || snapshot?.factory?.factoryName} />
        <InfoCard
          label="Dealer"
          value={trip.dealer?.dealerName || route?.to?.name || snapshot?.dealer?.dealerName}
        />
        <InfoCard
          label="SAP distance"
          value={formatDistance(Number(trip.sapKm ?? route?.sapKm ?? snapshot?.distance?.sapKm) * 1000)}
        />
        <InfoCard
          label="Permitted distance"
          value={hasPermittedDistance ? formatDistance(permittedKm * 1000) : "—"}
        />
        <InfoCard label="Trip distance" value={formatDistance(trip.distanceTravelledMeters)} />
        <InfoCard label="Extra distance" value={formatDistance(extraDistanceMeters)} icon={Activity} highlight />
        <InfoCard
          label="Trip duration"
          value={formatDuration(tripDurationSeconds)}
          detail={!trip.closedAt ? "In progress" : undefined}
          icon={Clock3}
        />
        {isLive && (
          <InfoCard
            label="Current speed"
            value={currentLocation ? `${Number(currentLocation.speedKmph || 0).toFixed(1)} km/h` : "—"}
            detail={currentLocation ? `Updated ${formatDate(currentLocation.recordedAt)}` : "Waiting for live position"}
            icon={Gauge}
          />
        )}
      </div>

      <TripMilestones milestones={trip.milestones} />

      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Section icon={UserRound} title="Truck & Driver">
          <dl>
            <DetailRow label="Truck number" value={trip.truck?.truckNumber} />
            <DetailRow label="Driver name" value={driver?.driverName} />
            <DetailRow label="Mobile number" value={driver?.mobileNumber} />
            <DetailRow label="Licence number" value={driver?.licenceNumber || snapshot?.driver?.licenceNumber} />
          </dl>
        </Section>

        <Section icon={FileText} title="Full Trip Details">
          <dl>
            <DetailRow label="DC number" value={trip.dc?.dcNumber} />
            <DetailRow label="Started at" value={formatDate(trip.startedAt)} />
            <DetailRow label="Closed at" value={formatDate(trip.closedAt)} />
            <DetailRow label="Closed at factory" value={trip.closedAtFactory?.factoryName} />
          </dl>
        </Section>

        <Section icon={CheckCircle2} title="Dealer Arrival & Bag Clearance">
          <dl>
            <DetailRow label="Dealer entry time" value={formatDate(trip.enteredDealerAt)} />
            <DetailRow label="Clearance status" value={formatStatus(trip.clearanceStatus)} />
            <DetailRow label="Bag count" value={trip.bagCount?.toLocaleString("en-IN")} />
            <DetailRow label="Bag count submitted" value={formatDate(trip.bagCountSubmittedAt)} />
          </dl>
        </Section>

        <Section icon={Route} title="Route deviation">
          <dl>
            <DetailRow label="Route status" value={formatStatus(trip.routeStatus)} />
            <DetailRow label="Deviation count" value={trip.deviationCount ?? 0} />
            <DetailRow label="Last deviation" value={formatDate(trip.lastDeviationAt)} />
          </dl>
        </Section>

        <UnloadingRecords trip={trip} />
      </div>
    </div>
  );
}
