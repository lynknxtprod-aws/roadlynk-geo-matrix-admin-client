import { useEffect, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  ArrowLeft,
  Circle,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Route,
  Shapes,
  Crosshair,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  MapContainer,
  TileLayer,
  Polygon,
  Polyline,
  Circle as LeafletCircle,
  useMap,
} from "react-leaflet";

import {
  deleteFactory,
  getFactory,
  removeFactoryZone,
} from "./factories.api.js";
import {
  factoryCoordinates,
  formatFactoryAddress,
  factoryInitials,
} from "./factories.domain.js";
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

function MapBounds({ shapes, factoryPoint }) {
  const map = useMap();
  useEffect(() => {
    const points = [];
    for (const item of shapes) {
      const coordinates = item.geometry?.coordinates;
      if (item.shape === "circle" && Array.isArray(coordinates)) {
        const [lng, lat] = coordinates;
        const radius = Number(item.radiusMeters || 250);
        const latDelta = radius / 111320;
        const lngDelta =
          radius / (111320 * Math.max(0.1, Math.cos((lat * Math.PI) / 180)));
        points.push(
          [lat - latDelta, lng - lngDelta],
          [lat + latDelta, lng + lngDelta],
        );
        continue;
      }
      const flatten = (value) => {
        if (!Array.isArray(value)) return;
        if (
          value.length >= 2 &&
          typeof value[0] === "number" &&
          typeof value[1] === "number"
        ) {
          points.push([value[1], value[0]]);
          return;
        }
        value.forEach(flatten);
      };
      flatten(coordinates);
    }
    if (factoryPoint) points.push([factoryPoint.lat, factoryPoint.lng]);
    if (points.length) {
      map.fitBounds(points, { padding: [28, 28], maxZoom: 16 });
    } else if (factoryPoint) {
      map.setView([factoryPoint.lat, factoryPoint.lng], 14);
    }
  }, [map, shapes, factoryPoint]);
  return null;
}

function ZoneMapPreview({ shapes, factoryPoint }) {
  const center = factoryPoint
    ? [factoryPoint.lat, factoryPoint.lng]
    : [13.0827, 80.2707];
  return (
    <div className="overflow-hidden rounded-xl border border-border/70">
      <MapContainer
        center={center}
        zoom={factoryPoint ? 14 : 6}
        scrollWheelZoom={false}
        className="h-[280px] w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapBounds shapes={shapes} factoryPoint={factoryPoint} />
        {factoryPoint && (
          <LeafletCircle
            center={[factoryPoint.lat, factoryPoint.lng]}
            radius={35}
            pathOptions={{ color: "#64748b", fillOpacity: 0.35 }}
          />
        )}
        {shapes.map((item, index) => {
          const coords = item.geometry?.coordinates ?? [];
          if (item.shape === "circle") {
            return (
              <LeafletCircle
                key={index}
                center={[coords[1], coords[0]]}
                radius={item.radiusMeters || 250}
                pathOptions={{
                  color: "#0f766e",
                  fillColor: "#14b8a6",
                  fillOpacity: 0.16,
                  weight: 2,
                }}
              />
            );
          }
          if (item.shape === "polygon") {
            const ring = coords[0] ?? [];
            return (
              <Polygon
                key={index}
                positions={ring.map(([lng, lat]) => [lat, lng])}
                pathOptions={{
                  color: "#0f766e",
                  fillColor: "#14b8a6",
                  fillOpacity: 0.16,
                  weight: 2,
                }}
              />
            );
          }
          return (
            <Polyline
              key={index}
              positions={coords.map(([lng, lat]) => [lat, lng])}
              pathOptions={{ color: "#0f766e", weight: 4 }}
            />
          );
        })}
      </MapContainer>
    </div>
  );
}

function shapeDescription(item) {
  const coordinates = item.geometry?.coordinates ?? [];
  if (item.shape === "circle")
    return `Radius ${Number(item.radiusMeters || 0).toLocaleString("en-IN")} m`;
  if (item.shape === "polygon")
    return `${Math.max(0, (coordinates[0]?.length ?? 1) - 1)} boundary points`;
  return `${coordinates.length} line points`;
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
  const [removingZone, setRemovingZone] = useState(false);

  const point = factoryCoordinates(factory);
  const shapes = factory?.zone?.shapes ?? [];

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

  const handleRemoveZone = async () => {
    if (!window.confirm("Remove all zones configured for this factory?"))
      return;
    setRemovingZone(true);
    try {
      const saved = await removeFactoryZone(companyId, clientId, factoryId);
      await mutate(saved, { revalidate: false });
      await mutateCache(
        (key) =>
          Array.isArray(key) &&
          key[0] === "factories" &&
          key[1] === companyId &&
          key[2] === clientId,
      );
      toast.success("Zones removed");
    } catch (removeError) {
      toast.error(removeError?.message || "Unable to remove zones.");
    } finally {
      setRemovingZone(false);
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
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${shapes.length ? "bg-emerald-500/10 text-emerald-700" : "bg-secondary text-muted-foreground"}`}
          >
            <span
              className={`size-1.5 rounded-full ${shapes.length ? "bg-emerald-500" : "bg-muted-foreground/50"}`}
            />
            {shapes.length
              ? `${shapes.length} ${shapes.length === 1 ? "Zone" : "Zones"}`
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
              Factory Zone
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage the map boundaries that define this factory's operational
              zone.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {shapes.length > 0 && (
              <Button
                variant="secondary"
                className="h-10"
                loading={removingZone}
                onClick={handleRemoveZone}
              >
                <Trash2 />
                Remove all
              </Button>
            )}
            <Button
              className="h-10"
              onClick={() => navigate(geofencePath, { state: { clientName } })}
            >
              <Plus />
              {shapes.length ? "Edit zone" : "Draw zone"}
            </Button>
          </div>
        </div>

        {shapes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent/10 text-accent">
              <Shapes className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-base font-semibold">
              No Zone yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Draw one or more boundaries on the map to define where factory
              entry and exit events should be detected.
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
            <ZoneMapPreview shapes={shapes} factoryPoint={point} />
            <div className="space-y-3">
              {shapes.map((item, index) => (
                <div
                  key={`${item.shape}-${index}`}
                  className="flex items-center gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-sm"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-500/10 text-teal-700">
                    {item.shape === "line" ? (
                      <Route className="size-4" />
                    ) : item.shape === "circle" ? (
                      <Circle className="size-4" />
                    ) : (
                      <Shapes className="size-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold capitalize">
                      {item.shape} area {index + 1}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {shapeDescription(item)}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-emerald-700">
                    Saved
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
