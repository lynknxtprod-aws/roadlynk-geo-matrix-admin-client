
import {
  Activity,
  Clock3,
  MapPin,
  Package,
  Route,
  Truck,
  UserRound,
} from "lucide-react";

function display(value, suffix = "") {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return `${value}${suffix}`;
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN");
}

function Detail({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>

      <p className="mt-1 break-words text-sm font-medium text-foreground">
        {value ?? "—"}
      </p>
    </div>
  );
}

function Section({ icon: Icon, title, children }) {
  return (
    <section className="border-t border-border/70 pt-4 first:border-0 first:pt-0">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Icon className="size-4 text-accent" />
        {title}
      </h3>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        {children}
      </div>
    </section>
  );
}

export function TruckDetailsPanel({ item }) {
  if (!item) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed border-border bg-card p-6 text-center">
        <div>
          <Truck className="mx-auto size-8 text-muted-foreground/50" />

          <p className="mt-3 text-sm font-medium">
            Select a truck
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            Choose a truck from the list or map to inspect its active trip.
          </p>
        </div>
      </div>
    );
  }

  const { truck, location, activeTrip } = item;

  const driver = activeTrip?.driver;
  const factory = activeTrip?.factory;
  const destination = activeTrip?.destination;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
          <Truck className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-lg font-semibold">
            {truck?.truckNumber ?? "Unknown truck"}
          </h2>

          <p className="truncate text-xs text-muted-foreground">
            {truck?.truckId ?? truck?._id ?? "Truck details"}
          </p>
        </div>

        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
          Active trip
        </span>
      </div>

      <Section icon={Activity} title="Live location">
        <Detail
          label="Speed"
          value={location ? display(location.speedKmph, " km/h") : "No GPS"}
        />
        <Detail label="Provider" value={location?.provider} />
        <Detail label="Latitude" value={location?.lat} />
        <Detail label="Longitude" value={location?.lng} />
        <Detail label="Recorded at" value={formatDate(location?.recordedAt)} />
        <Detail label="Received at" value={formatDate(location?.receivedAt)} />
      </Section>

      <Section icon={Route} title="Trip and delivery challan">
        <Detail label="Trip ID" value={activeTrip?.activeTripId} />
        <Detail label="Trip status" value={activeTrip?.status} />
        <Detail label="DC number" value={activeTrip?.dcNumber} />
        <Detail label="DC ID" value={activeTrip?.dcId} />
        <Detail label="DC attached" value={formatDate(activeTrip?.dcAttachedAt)} />
        <Detail label="Started at" value={formatDate(activeTrip?.startedAt)} />
        <Detail label="Company ID" value={activeTrip?.companyId} />
        <Detail label="Client ID" value={activeTrip?.clientId} />
      </Section>

      <Section icon={UserRound} title="Driver">
        <Detail label="Name" value={driver?.driverName} />
        <Detail label="Mobile" value={driver?.mobileNumber} />
        <Detail label="Driver ID" value={driver?._id} />
        <Detail label="Truck reference" value={activeTrip?.truck?.truckId} />
      </Section>

      <Section icon={MapPin} title="Journey">
        <Detail label="Factory" value={factory?.factoryName} />
        <Detail label="Factory ID" value={factory?.factoryId} />
        <Detail label="Destination" value={destination?.name} />
        <Detail label="Dealer ID" value={destination?.dealerId} />
        <Detail label="Route status" value={activeTrip?.routeStatus} />

        <Detail
          label="Distance travelled"
          value={display(
            activeTrip?.distanceTravelledMeters == null
              ? null
              : (
                  Number(activeTrip.distanceTravelledMeters) / 1000
                ).toFixed(1),
            " km",
          )}
        />

        <Detail
          label="Permitted distance"
          value={display(activeTrip?.permittedKm, " km")}
        />

        <Detail
          label="Deviation count"
          value={activeTrip?.deviationCount}
        />

        <Detail
          label="Last deviation"
          value={formatDate(activeTrip?.lastDeviationAt)}
        />
      </Section>

      <Section icon={Package} title="Bag count and clearance">
        <Detail label="Bag count" value={activeTrip?.bagCount} />
        <Detail label="Clearance status" value={activeTrip?.clearanceStatus} />

        <Detail
          label="Submitted at"
          value={formatDate(activeTrip?.bagCountSubmittedAt)}
        />

        <Detail
          label="Last trip location"
          value={
            activeTrip?.lastLocation
              ? `${activeTrip.lastLocation.lat}, ${activeTrip.lastLocation.lng}`
              : "—"
          }
        />

        <Detail
          label="Last trip record"
          value={formatDate(activeTrip?.lastRecordedAt)}
        />
      </Section>

      <div className="flex items-center gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
        <Clock3 className="size-3.5" />
        Live data is updated as telemetry events arrive.
      </div>
    </div>
  );
}
