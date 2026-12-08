import { useEffect, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  ArrowLeft,
  Circle,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Shapes,
  Crosshair,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  AdvancedMarker,
  Circle as MapCircle,
  Map,
  Polygon as MapPolygon,
  useMap,
} from "@vis.gl/react-google-maps";

import { deleteFactory, getFactory } from "./factories.api.js";
import {
  factoryCoordinates,
  formatFactoryAddress,
  factoryInitials,
} from "./factories.domain.js";
import {
  describeShape,
  readGeofences,
  shapeExtent,
} from "./geofence/geofence.geometry.js";
import { ZONE_TYPES } from "./geofence/geofence.rules.js";
import {
  GoogleMapsProvider,
  GOOGLE_MAPS_MAP_ID,
} from "../../lib/maps/GoogleMapsProvider.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { useToast } from "../../components/ui/Toast.jsx";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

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

function MapBounds({ zones, factoryPoint }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !window.google?.maps) return;
    const points = zones.flatMap((zone) => shapeExtent(zone.shape));
    if (factoryPoint) points.push(factoryPoint);
    if (points.length > 1) {
      const bounds = new window.google.maps.LatLngBounds();
      points.forEach((point) => bounds.extend(point));
      map.fitBounds(bounds, 32);
    } else if (factoryPoint) {
      map.setCenter(factoryPoint);
      map.setZoom(16);
    }
  }, [map, zones, factoryPoint]);
  return null;
}

/** Read-only Google Maps preview of the saved factory and weighbridge zones. */
function ZoneMapPreview({ zones, factoryPoint }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border/70">
      <GoogleMapsProvider fallbackClassName="h-[280px]">
        <Map
          className="h-[280px] w-full"
          mapId={GOOGLE_MAPS_MAP_ID}
          defaultCenter={factoryPoint ?? { lat: 13.0827, lng: 80.2707 }}
          defaultZoom={factoryPoint ? 16 : 6}
          mapTypeId="satellite"
          disableDefaultUI
          zoomControl
          gestureHandling="cooperative"
          clickableIcons={false}
        >
          <MapBounds zones={zones} factoryPoint={factoryPoint} />
          {zones.map(({ zoneType, shape }, index) => {
            const type = ZONE_TYPES[zoneType];
            const style = {
              strokeColor: type.stroke,
              strokeWeight: 2.5,
              fillColor: type.fill,
              fillOpacity: 0.45,
              clickable: false,
            };
            return shape.shape === "circle" ? (
              <MapCircle
                key={`${zoneType}-${index}`}
                center={shape.center}
                radius={shape.radiusMeters}
                {...style}
              />
            ) : (
              <MapPolygon
                key={`${zoneType}-${index}`}
                paths={[shape.points]}
                {...style}
              />
            );
          })}
          {factoryPoint && (
            <AdvancedMarker position={factoryPoint} title="Factory GPS point">
              <span className="block size-3.5 rounded-full border-2 border-white bg-slate-600 shadow" />
            </AdvancedMarker>
          )}
        </Map>
      </GoogleMapsProvider>
    </div>
  );
}

export function FactoryOverviewPage() {
  const { companyId, clientId, factoryId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();
  const clientName = location.state?.clientName;
  const basePath = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/factories`;
  const {
    data: factory,
    error,
    isLoading,
    mutate,
  } = useSWR(["factory", companyId, clientId, factoryId], () =>
    getFactory(companyId, clientId, factoryId),
  );
  const [deletingFactory, setDeletingFactory] = useState(false);

  const point = factoryCoordinates(factory);
  const geofences = readGeofences(factory);
  const zones = [
    ...geofences.factory.map((shape) => ({ zoneType: "factory", shape })),
    ...(geofences.weighbridge
      ? [{ zoneType: "weighbridge", shape: geofences.weighbridge }]
      : []),
  ];

  const handleDeleteFactory = async () => {
    if (!window.confirm(`Permanently delete "${factory.factoryName}"?`)) return;
    setDeletingFactory(true);
    try {
      await deleteFactory(companyId, clientId, factoryId);
      await mutateCache(
        (key) =>
          Array.isArray(key) &&
          key[0] === "factories" &&
          key[1] === companyId &&
          key[2] === clientId,
      );
      toast.success("Factory deleted");
      navigate(basePath, { state: { clientName } });
    } catch (deleteError) {
      toast.error(deleteError?.message || "Unable to delete factory.");
      setDeletingFactory(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4" aria-busy="true">
        <div className="h-44 animate-pulse rounded-2xl bg-secondary" />
        <div className="h-72 animate-pulse rounded-2xl bg-secondary" />
      </div>
    );
  }

  if (error || !factory) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border/70 bg-card px-6 py-14 text-center shadow-card">
        <p className="font-medium">
          {error ? "Couldn't load this factory" : "Factory not found"}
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
            Back to factories
          </Link>
        </div>
      </div>
    );
  }

  const geofencePath = `${basePath}/${encodeURIComponent(factoryId)}/geofence`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to={basePath}
            state={{ clientName }}
            aria-label="Back to factories"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-input bg-card shadow-sm transition hover:bg-secondary"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              {clientName || "Client"} <span className="px-1">/</span> Factory
              overview
            </p>
            <h1 className="truncate font-display text-2xl font-semibold tracking-tight">
              {factory.factoryName}
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={`${basePath}/${encodeURIComponent(factoryId)}/edit`}
            state={{ clientName }}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-input bg-card px-4 text-sm font-medium shadow-sm transition hover:bg-secondary"
          >
            <Pencil className="size-4" />
            Edit factory
          </Link>
          {/* <Button
            variant="ghost"
            className="h-10 text-destructive hover:bg-destructive/10 hover:text-destructive"
            loading={deletingFactory}
            onClick={handleDeleteFactory}
          >
            <Trash2 />
            Delete
          </Button> */}
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
        <div className="flex flex-wrap items-center gap-4 border-b border-border/70 p-5 sm:p-6">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-accent/10 font-display text-lg font-semibold text-accent">
            {factoryInitials(factory.factoryName)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-semibold">
              {factory.factoryName}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {factory.factoryCode
                ? `Factory code: ${factory.factoryCode}`
                : "Factory profile"}{" "}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${zones.length ? "bg-emerald-500/10 text-emerald-700" : "bg-secondary text-muted-foreground"}`}
          >
            <span
              className={`size-1.5 rounded-full ${zones.length ? "bg-emerald-500" : "bg-muted-foreground/50"}`}
            />
            {zones.length
              ? `${zones.length} ${zones.length === 1 ? "Zone" : "Zones"}`
              : "Zone not configured"}
          </span>
        </div>
        {/* <dl className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
          <Detail icon={MapPin} label="Factory address">
            {formatFactoryAddress(factory.address) || "Address not provided"}
          </Detail>
          <Detail icon={Crosshair} label="GPS coordinates">
            <span className="font-mono">
              {point
                ? `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`
                : "Not provided"}
            </span>
          </Detail>
          <Detail icon={MapPin} label="City">
            {factory.address?.city || "—"}
          </Detail>
          <Detail icon={MapPin} label="District">
            {factory.address?.district || "—"}
          </Detail>
          <Detail icon={MapPin} label="State">
            {factory.address?.state || "—"}
          </Detail>
          <Detail icon={MapPin} label="PIN code">
            {factory.address?.pincode || "—"}
          </Detail>
        </dl> */}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow text-accent">Operational boundaries</p>
            <h2 className="mt-1 font-display text-xl font-semibold">
              Geofences
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The factory zones and the weighbridge zone used to detect entry,
              exit and weighing events.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              className="h-10"
              onClick={() => navigate(geofencePath, { state: { clientName } })}
            >
              <Plus />
              {zones.length ? "Edit geofences" : "Draw geofences"}
            </Button>
          </div>
        </div>

        {zones.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent/10 text-accent">
              <Shapes className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-base font-semibold">
              No Zone yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Draw at least one factory zone and the weighbridge zone to
              define where entry, exit and weighing events are detected.
            </p>
            <Button
              className="mt-5"
              onClick={() => navigate(geofencePath, { state: { clientName } })}
            >
              <Plus />
              Create first geofence
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]">
            <ZoneMapPreview zones={zones} factoryPoint={point} />
            <div className="space-y-3">
              {zones.map(({ zoneType, shape }, index) => {
                const type = ZONE_TYPES[zoneType];
                const number =
                  zones.slice(0, index + 1).filter((z) => z.zoneType === zoneType).length;
                return (
                  <div
                    key={`${zoneType}-${index}`}
                    className="flex items-center gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-sm"
                  >
                    <span
                      className="grid size-10 shrink-0 place-items-center rounded-xl"
                      style={{ backgroundColor: `${type.fill}1f`, color: type.stroke }}
                    >
                      {shape.shape === "circle" ? (
                        <Circle className="size-4" />
                      ) : (
                        <Shapes className="size-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">
                        {type.max === 1 ? type.singular : `${type.singular} ${number}`}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        <span className="capitalize">{shape.shape}</span> · {describeShape(shape)}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-emerald-700">
                      Saved
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
