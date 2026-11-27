import { useEffect } from "react";
import useSWR from "swr";
import {
  MapContainer,
  TileLayer,
  Circle,
  CircleMarker,
  Popup,
  useMap,
} from "react-leaflet";
import {
  ArrowLeft,
  Crosshair,
  MapPin,
  Pencil,
  Phone,
  Radius,
  Store,
  UserRound,
} from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";

import { getDealer } from "./dealers.api.js";
import {
  dealerCoordinates,
  dealerInitials,
  formatDealerAddress,
} from "./dealers.domain.js";
import { getClient } from "../clients/clients.api.js";
import { Button } from "../../components/ui/Button.jsx";

function Detail({ icon: Icon, label, children }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </dt>
        <dd className="mt-0.5 break-words text-sm">{children}</dd>
      </div>
    </div>
  );
}

function MapBounds({ point, radiusMeters }) {
  const map = useMap();
  useEffect(() => {
    if (!point || !Number.isFinite(radiusMeters) || radiusMeters <= 0) return;
    const latDelta = radiusMeters / 111320;
    const lngDelta =
      radiusMeters /
      (111320 * Math.max(0.1, Math.cos((point.lat * Math.PI) / 180)));
    map.fitBounds(
      [
        [point.lat - latDelta, point.lng - lngDelta],
        [point.lat + latDelta, point.lng + lngDelta],
      ],
      { padding: [28, 28], maxZoom: 16 },
    );
  }, [map, point?.lat, point?.lng, radiusMeters]);
  return null;
}

function DealerMapPreview({ dealer, point, zoneKm }) {
  const radiusMeters = Number(zoneKm) * 1000;
  const hasRadius = Number.isFinite(radiusMeters) && radiusMeters > 0;
  const center = point ? [point.lat, point.lng] : [13.0827, 80.2707];

  return (
    <div className="overflow-hidden rounded-xl border border-border/70">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
        <div>
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">
            Dealer location
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            The circular zone is generated automatically from the parent
            client's configuration.
          </p>
        </div>
        {hasRadius && (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-accent/10 px-2.5 py-1.5 text-xs font-semibold text-accent">
            <Radius className="size-3.5" />
            {zoneKm} km radius
          </span>
        )}
      </div>

      {point && hasRadius ? (
        <>
          <MapContainer
            center={center}
            zoom={13}
            scrollWheelZoom={false}
            className="h-[300px] w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapBounds point={point} radiusMeters={radiusMeters} />
            <Circle
              center={center}
              radius={radiusMeters}
              pathOptions={{
                color: "#0f766e",
                fillColor: "#14b8a6",
                fillOpacity: 0.16,
                weight: 2,
              }}
            />
            <CircleMarker
              center={center}
              radius={7}
              pathOptions={{
                color: "#ffffff",
                weight: 2,
                fillColor: "#0f766e",
                fillOpacity: 1,
              }}
            >
              <Popup>
                <strong>{dealer.dealerName}</strong>
                <br />
                {point.lat.toFixed(6)}, {point.lng.toFixed(6)}
              </Popup>
            </CircleMarker>
          </MapContainer>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-4 py-3 text-xs text-muted-foreground sm:px-5">
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-teal-700" />
              Dealer coordinates
            </span>
            <span>
              Circle radius: {radiusMeters.toLocaleString("en-IN")} metres
            </span>
          </div>
        </>
      ) : (
        <div className="grid min-h-[260px] place-items-center px-6 py-10 text-center">
          <div>
            <MapPin className="mx-auto size-8 text-muted-foreground/50" />
            <p className="mt-3 text-sm font-medium">
              {!point
                ? "Dealer coordinates not available"
                : "Client zone radius unavailable"}
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
              {!point
                ? "Update the dealer with latitude and longitude to display its map marker and circular zone."
                : "The map needs a valid zoneKm value from the parent client to calculate the circular zone."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function DealerOverviewPage() {
  const { companyId, clientId, dealerId } = useParams();
  const location = useLocation();
  const basePath = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/dealers`;

  const {
    data: dealer,
    error,
    isLoading,
    mutate,
  } = useSWR(
    ["dealer", companyId, clientId, dealerId],
    ([, company, client, id]) => getDealer(company, client, id),
  );
  const {
    data: client,
    error: clientError,
    isLoading: clientLoading,
    mutate: mutateClient,
  } = useSWR(["client", companyId, clientId], ([, company, id]) =>
    getClient(company, id),
  );

  const point = dealerCoordinates(dealer);
  const clientName = client?.clientName || location.state?.clientName;

  if (isLoading || clientLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4" aria-busy="true">
        <div className="h-44 animate-pulse rounded-2xl bg-secondary" />
        <div className="h-72 animate-pulse rounded-2xl bg-secondary" />
      </div>
    );
  }

  if (error || !dealer) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border/70 bg-card px-6 py-14 text-center shadow-card">
        <p className="font-medium">
          {error ? "Couldn't load this dealer" : "Dealer not found"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {error?.message ||
            "It may have been removed, or the link is incorrect."}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          {error && (
            <Button variant="secondary" onClick={() => mutate()}>
              Try again
            </Button>
          )}
          <Link
            to={basePath}
            state={{ clientName }}
            className="inline-flex h-9 items-center px-3 text-sm font-medium text-accent hover:underline"
          >
            Back to dealers
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to={basePath}
            state={{ clientName }}
            aria-label="Back to dealers"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-input bg-card shadow-sm transition hover:bg-secondary"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              {clientName || "Client"} <span className="px-1">/</span> Dealer
              overview
            </p>
            <h1 className="truncate font-display text-2xl font-semibold tracking-tight">
              {dealer.dealerName}
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={`${basePath}/${encodeURIComponent(dealerId)}/edit`}
            state={{ clientName }}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-input bg-card px-4 text-sm font-medium shadow-sm transition hover:bg-secondary"
          >
            <Pencil className="size-4" />
            Edit dealer
          </Link>
          {/* Keep dealer deletion out of the overview, following the Factory overview pattern. */}
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
        <div className="flex flex-wrap items-center gap-4 border-b border-border/70 p-5 sm:p-6">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-accent/10 font-display text-lg font-semibold text-accent">
            {dealerInitials(dealer.dealerName)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-semibold">
              {dealer.dealerName}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Dealer code: {dealer.dealerCode || "—"}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${point ? "bg-emerald-500/10 text-emerald-700" : "bg-secondary text-muted-foreground"}`}
          >
            <span
              className={`size-1.5 rounded-full ${point ? "bg-emerald-500" : "bg-muted-foreground/50"}`}
            />
            {point ? "Coordinates configured" : "Coordinates not configured"}
          </span>
        </div>

        {/* <dl className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
          <Detail icon={MapPin} label="Dealer address">{formatDealerAddress(dealer.address) || "Address not provided"}</Detail>
          <Detail icon={Crosshair} label="GPS coordinates"><span className="font-mono">{point ? `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}` : "Not provided"}</span></Detail>
          <Detail icon={UserRound} label="Contact person">{dealer.contactPerson || "—"}</Detail>
          <Detail icon={Phone} label="Phone">{dealer.phone || "—"}</Detail>
          <Detail icon={Store} label="Parent client">{client?.clientName || "—"}</Detail>
          <Detail icon={Radius} label="Zone radius">{client?.zoneKm != null ? `${client.zoneKm} km · inherited from client` : "Client zone unavailable"}</Detail>
        </dl> */}
      </section>

      {clientError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-4">
          <p className="text-sm text-destructive">
            Couldn't load the client's zone configuration: {clientError.message}
          </p>
          <Button variant="secondary" onClick={() => mutateClient()}>
            Retry client details
          </Button>
        </div>
      ) : (
        <DealerMapPreview
          dealer={dealer}
          point={point}
          zoneKm={client?.zoneKm}
        />
      )}
    </div>
  );
}
