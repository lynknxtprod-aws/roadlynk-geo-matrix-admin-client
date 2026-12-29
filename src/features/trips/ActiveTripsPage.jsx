import { useState } from "react";
import { Eye, Navigation } from "lucide-react";
import { PATHS, ScopedLink, useGo, useScope } from "@/app/navigation.jsx";
import { DataList } from "@/shared/components/common/DataList.jsx";
import { listButton } from "@/shared/components/common/ListStates.jsx";
import { PageHeader } from "@/shared/components/common/PageHeader.jsx";
import { formatPhoneDisplay } from "@/shared/utils/formatPhone.js";
import { getActiveCompanyTrips } from "./services/tripsService.js";
import { formatDate, formatDistance } from "./tripDetailsUi.jsx";

const SEARCH_FIELDS = [
  (trip) => trip.truck?.truckNumber,
  "dcNumber",
  (trip) => trip.driver?.driverName,
  (trip) => trip.driver?.mobileNumber,
  (trip) => trip.factory?.factoryName,
];
const NOUN = { one: "active trip", many: "active trips" };

/** Where the trip is in its round trip, from the fields the list endpoint returns. */
function tripStage(trip) {
  if (!trip.dcId) return { label: "Waiting for DC", tone: "bg-amber-50 text-amber-700 ring-amber-600/20" };
  if (trip.unloadingCompleted) {
    // Where it returns to and the km left come from the server's returnTrip.
    const name = trip.returnTrip?.factoryName;
    const meters = Number(trip.returnTrip?.distanceMeters);
    return {
      label: name ? `Returning to ${name}` : "Returning to factory",
      detail: Number.isFinite(meters)
        ? `${(meters / 1000).toLocaleString("en-IN", { maximumFractionDigits: 1 })} km to go`
        : null,
      tone: "bg-green-50 text-green-700 ring-green-600/20",
    };
  }
  return { label: "Delivering to dealer", tone: "bg-blue-50 text-blue-700 ring-blue-600/20" };
}

const COLUMNS = [
  {
    header: "Driver",
    render: (trip) =>
      trip.driver?.driverName ? (
        <span className="block min-w-0">
          <span className="block truncate font-medium text-slate-800">{trip.driver.driverName}</span>
          {trip.driver.mobileNumber && (
            <span className="font-mono text-xs tabular-nums text-slate-500">{formatPhoneDisplay(trip.driver.mobileNumber)}</span>
          )}
        </span>
      ) : (
        <span className="text-slate-400">No driver</span>
      ),
  },
  { header: "Factory", render: (trip) => <span className="block truncate">{trip.factory?.factoryName || "—"}</span> },
  { header: "Started", render: (trip) => <span className="whitespace-nowrap">{formatDate(trip.startedAt)}</span> },
  {
    header: "Travelled",
    render: (trip) => <span className="whitespace-nowrap tabular-nums">{formatDistance(trip.distanceTravelledMeters)}</span>,
  },
  {
    header: "Stage",
    render: (trip) => {
      const stage = tripStage(trip);
      return (
        <span className="inline-flex flex-col items-start gap-1">
          <span className={`inline-flex whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ring-1 ${stage.tone}`}>
            {stage.label}
          </span>
          {stage.detail && <span className="text-xs tabular-nums text-muted-foreground">{stage.detail}</span>}
        </span>
      );
    },
  },
  {
    header: "Route",
    render: (trip) =>
      trip.routeStatus === "deviated" ? (
        <span className="inline-flex whitespace-nowrap rounded-md bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-600/20">
          Deviated
        </span>
      ) : (
        <span className="whitespace-nowrap text-xs font-medium text-slate-500">On route</span>
      ),
  },
];

/** Every active trip of the selected company (GET /companies/:companyId/trips/active). */
export function ActiveTripsPage() {
  const { companyId } = useScope();
  const go = useGo();
  const [total, setTotal] = useState();

  // Same selection the War Room uses to open a trip: truck and trip together.
  const scopeOf = (trip) => ({ truckId: trip.truck?._id ?? null, tripId: trip.tripId });
  const stateOf = (trip) => ({ truckNumber: trip.truck?.truckNumber });

  return (
    <section className="mx-auto max-w-7xl">
      <PageHeader title="Active trips" description="Trips currently in progress for this company, newest first" count={total} countLabel="in progress" />
      <DataList
        swrKey={(page, limit) => ["active-trips", companyId, page, limit]}
        fetchPage={(page, limit) => getActiveCompanyTrips(companyId, { page, limit })}
        itemsKey="trips"
        searchFields={SEARCH_FIELDS}
        searchPlaceholder="Search truck, DC, driver or factory..."
        noun={NOUN}
        icon={Navigation}
        emptyDescription="Trips appear here when a truck enters a factory and starts a trip."
        onTotal={setTotal}
        primary={(trip) => ({
          title: trip.truck?.truckNumber || "Unknown truck",
          code: trip.dcNumber || undefined,
          href: PATHS.trip,
          scope: scopeOf(trip),
          state: stateOf(trip),
          subtitle: trip.dcNumber ? undefined : "No DC attached",
        })}
        columns={COLUMNS}
        onOpen={(trip) => go(PATHS.trip, scopeOf(trip), { state: stateOf(trip) })}
        action={(trip) => (
          <ScopedLink
            to={PATHS.trip}
            scope={scopeOf(trip)}
            state={stateOf(trip)}
            className={listButton.view}
            aria-label={`View trip for ${trip.truck?.truckNumber || "truck"}`}
          >
            <Eye className="size-3.5" />
            View
          </ScopedLink>
        )}
      />
    </section>
  );
}
