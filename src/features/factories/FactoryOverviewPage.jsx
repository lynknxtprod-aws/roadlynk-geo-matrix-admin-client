import { useEffect } from "react";
import useSWR from "swr";
import { Circle, Crosshair, MapPin, Pencil, PenTool, RefreshCw, Shapes } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  AdvancedMarker,
  Circle as MapCircle,
  Map,
  Polygon as MapPolygon,
  useMap,
} from "@vis.gl/react-google-maps";

import { getFactory } from "./factories.api.js";
import { factoryCoordinates, formatFactoryAddress } from "./factories.domain.js";
import { describeShape, readGeofences, shapeExtent } from "./geofence/geofence.geometry.js";
import { ZONE_TYPES } from "./geofence/geofence.rules.js";
import { CodeBadge } from "@/shared/components/common/CodeBadge.jsx";
import {
  GoogleMapsProvider,
  GOOGLE_MAPS_MAP_ID,
} from "@/shared/lib/maps/GoogleMapsProvider.jsx";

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

const styleOf = (zoneType) => ({
  strokeColor: ZONE_TYPES[zoneType].stroke,
  strokeWeight: 2.5,
  fillColor: ZONE_TYPES[zoneType].fill,
  fillOpacity: 0.45,
  clickable: false,
});

/** Read-only Google Maps preview of the saved factory and weighbridge zones. */
function ZoneMapPreview({ zones, factoryPoint }) {
  return (
    <div className="overflow-hidden rounded-[6px] border border-slate-200">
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
          {zones.map(({ zoneType, shape }, index) =>
            shape.shape === "circle" ? (
              <MapCircle key={index} center={shape.center} radius={shape.radiusMeters} {...styleOf(zoneType)} />
            ) : (
              <MapPolygon key={index} paths={[shape.points]} {...styleOf(zoneType)} />
            ),
          )}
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

const secondaryButton =
  "inline-flex items-center gap-2 rounded-[6px] border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50";
const primaryButton =
  "inline-flex items-center gap-2 rounded-[6px] bg-red-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm shadow-red-600/25 transition-colors hover:bg-red-700";

/** One factory: its details, then its geofences on a map. Navigation back is in the breadcrumb. */
export function FactoryOverviewPage() {
  const { companyId, clientId, factoryId } = useParams();
  const location = useLocation();
  const clientName = location.state?.clientName;
  const basePath = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/factories`;
  const { data: factory, error, isLoading, mutate } = useSWR(["factory", companyId, clientId, factoryId], () =>
    getFactory(companyId, clientId, factoryId),
  );

  const point = factoryCoordinates(factory);
  const geofences = readGeofences(factory);
  const zones = [
    ...geofences.factory.map((shape) => ({ zoneType: "factory", shape })),
    ...(geofences.weighbridge ? [{ zoneType: "weighbridge", shape: geofences.weighbridge }] : []),
  ];

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5" aria-busy="true">
        <div className="h-16 animate-pulse rounded-[6px] bg-slate-100" />
        <div className="h-80 animate-pulse rounded-[6px] bg-slate-100" />
      </div>
    );
  }

  if (error || !factory) {
    return (
      <div className="mx-auto max-w-lg px-6 py-14 text-center">
        <p className="text-sm font-bold text-slate-900">{error ? "Couldn't load this factory" : "Factory not found"}</p>
        <p className="mt-1 text-xs text-slate-500">{error?.message || "It may have been removed, or the link is incorrect."}</p>
        <div className="mt-5 flex justify-center gap-3">
          {error && (
            <button type="button" className={secondaryButton} onClick={() => mutate()}>
              <RefreshCw className="size-4" />
              Try again
            </button>
          )}
          <Link to={basePath} state={{ clientName }} className={secondaryButton}>
            Back to factories
          </Link>
        </div>
      </div>
    );
  }

  const geofencePath = `${basePath}/${encodeURIComponent(factoryId)}/geofence`;
  const address = formatFactoryAddress(factory.address);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Details */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{factory.factoryName}</h1>
            <CodeBadge code={factory.factoryCode} />
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0 text-slate-400" />
              {address || "No address"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Crosshair className="size-3.5 shrink-0 text-slate-400" />
              <span className="font-mono">{point ? `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}` : "No GPS point"}</span>
            </span>
          </div>
        </div>
        <Link to={`${basePath}/${encodeURIComponent(factoryId)}/edit`} state={{ clientName }} className={secondaryButton}>
          <Pencil className="size-4" />
          Edit
        </Link>
      </header>

      {/* Geofences */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              Geofences
              {zones.length > 0 && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-600">{zones.length}</span>
              )}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">Where entry, exit and weighing are detected.</p>
          </div>
          <Link to={geofencePath} state={{ clientName }} className={primaryButton}>
            <PenTool className="size-4" />
            {zones.length ? "Edit geofences" : "Draw geofences"}
          </Link>
        </div>

        {zones.length === 0 ? (
          <div className="py-14 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-400">
              <Shapes className="size-6" />
            </span>
            <p className="mt-3 text-sm font-bold text-slate-900">No geofences yet</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">Draw the factory zones and the weighbridge zone on the map.</p>
          </div>
        ) : (
          <div className="grid gap-5 pt-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(16rem,0.7fr)]">
            <ZoneMapPreview zones={zones} factoryPoint={point} />
            <ul className="divide-y divide-slate-100 self-start">
              {zones.map(({ zoneType, shape }, index) => {
                const type = ZONE_TYPES[zoneType];
                const number = zones.slice(0, index + 1).filter((zone) => zone.zoneType === zoneType).length;
                return (
                  <li key={index} className="flex items-center gap-3 py-3">
                    <span
                      className="grid size-9 shrink-0 place-items-center rounded-[6px]"
                      style={{ backgroundColor: `${type.fill}1f`, color: type.stroke }}
                    >
                      {shape.shape === "circle" ? <Circle className="size-4" /> : <Shapes className="size-4" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{type.max === 1 ? type.singular : `${type.singular} ${number}`}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="capitalize">{shape.shape}</span> · {describeShape(shape)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
