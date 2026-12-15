import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minimize2, PackageOpen } from "lucide-react";
import {
  AdvancedMarker,
  Circle,
  ControlPosition,
  InfoWindow,
  Map,
  MapControl,
  Polyline,
  useMap,
} from "@vis.gl/react-google-maps";

import { GoogleMapsProvider, GOOGLE_MAPS_MAP_ID } from "@/shared/lib/maps/GoogleMapsProvider.jsx";
import {
  circleCorners,
  distanceMeters,
  fitMapToPoints,
  focusMapOn,
  fromGeoJsonCoordinates,
  isValidLatLng,
  toLatLng,
} from "@/shared/lib/maps/mapGeometry.js";

const DEFAULT_CENTER = { lat: 13.0827, lng: 80.2707 };
// Fits the window below the page header and tabs, between 360px and 520px.
const MAP_HEIGHT = "h-[clamp(360px,calc(100dvh-26rem),520px)]";

const TRUCK_SVG = (
  <svg viewBox="0 0 32 32" width="27" height="27" aria-hidden="true">
    <path fill="#0f766e" d="M3 7h17a2 2 0 0 1 2 2v4h4l4 5v7h-3.2a4 4 0 0 1-7.6 0h-8.4a4 4 0 0 1-7.6 0H2V9a2 2 0 0 1 1-2Z" />
    <path fill="#fff" d="M23 15v4h5l-3.2-4zM5 10h13v7H5z" />
    <circle cx="10" cy="24" r="2.3" fill="#334155" />
    <circle cx="23" cy="24" r="2.3" fill="#334155" />
  </svg>
);

/** Round marker: white ring around a coloured dot. */
function Dot({ color, size = 18, ring = 2 }) {
  return (
    <span
      className="block rounded-full shadow-md"
      style={{ width: size, height: size, backgroundColor: color, border: `${ring}px solid #fff` }}
    />
  );
}

/** Truck marker turned to the GPS heading. */
function TruckIcon({ heading }) {
  const degrees = Number(heading);
  return (
    <span
      className="grid size-9 place-items-center rounded-full border-2 border-white bg-white shadow-[0_1px_5px_#0006]"
      style={{ transform: `rotate(${Number.isFinite(degrees) ? degrees : 0}deg)` }}
    >
      {TRUCK_SVG}
    </span>
  );
}

/** Fits the map to the trip once, then centres on the live truck once. */
function FitTripBounds({ points, currentLocation, isActive }) {
  const map = useMap();
  const hasFittedTripRef = useRef(false);
  const centeredOnTruckRef = useRef(false);

  useEffect(() => {
    if (hasFittedTripRef.current) return;
    if (fitMapToPoints(map, points, { padding: 36, maxZoom: 15, singleZoom: 14 })) {
      hasFittedTripRef.current = true;
    }
  }, [map, points]);

  useEffect(() => {
    if (!map || !isActive || centeredOnTruckRef.current || !currentLocation) return;
    focusMapOn(map, currentLocation, 15);
    centeredOnTruckRef.current = true;
  }, [map, currentLocation?.lat, currentLocation?.lng, isActive]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

// Unloading points closer than this share one marker, so none hides another.
const UNLOAD_GROUP_METERS = 30;

/** Numbers every unloading (1 = first) and groups the ones at about the same spot. */
function groupUnloadingPoints(records) {
  const groups = [];
  records.forEach((record, index) => {
    if (!record.position) return;
    const item = { ...record, number: index + 1 };
    const near = groups.find((group) => distanceMeters(group.position, record.position) <= UNLOAD_GROUP_METERS);
    if (near) near.items.push(item);
    else groups.push({ key: `unload:${record.key}`, position: record.position, items: [item] });
  });
  return groups;
}

const groupLabel = (items) =>
  items.length === 1
    ? String(items[0].number)
    : items.every((item, i) => i === 0 || item.number === items[i - 1].number + 1)
      ? `${items[0].number}–${items.at(-1).number}`
      : items.map((item) => item.number).join(",");

function UnloadingDetails({ record, formatTime }) {
  return (
    <div>
      <dl className="grid min-w-52 grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-slate-500">Bags unloaded</dt>
        <dd className="font-semibold">{record.bagsUnloaded.toLocaleString("en-IN")}</dd>
        <dt className="text-slate-500">Recorded at</dt>
        <dd>{formatTime(record.at)}</dd>
        <dt className="text-slate-500">Location</dt>
        <dd className="font-mono">
          {record.position.lat.toFixed(6)}, {record.position.lng.toFixed(6)}
        </dd>
      </dl>
      {record.imageUrl ? (
        <a href={record.imageUrl} target="_blank" rel="noreferrer" className="mt-2 block" title="Open the unloading photo">
          <img
            src={record.imageUrl}
            alt={`Unloading ${record.number} proof`}
            className="max-h-40 w-full rounded-md border border-slate-200 object-cover"
            onError={(event) => {
              event.currentTarget.replaceWith(Object.assign(document.createElement("span"), { textContent: "Open photo", className: "text-xs text-blue-700 underline" }));
            }}
          />
        </a>
      ) : (
        <p className="mt-2 text-xs text-slate-500">No photo</p>
      )}
    </div>
  );
}

const mapButton =
  "inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-xs font-medium text-foreground shadow-md hover:bg-secondary";

/** Top-right map buttons: Recenter truck (active trips) and Expand / Exit full view. */
function MapButtons({ currentLocation, expanded, onToggleExpanded }) {
  const map = useMap();
  return (
    <MapControl position={ControlPosition.TOP_RIGHT}>
      <div className="m-3 flex gap-2">
        {currentLocation && (
          <button type="button" className={mapButton} onClick={() => focusMapOn(map, currentLocation, 15)}>
            Recenter truck
          </button>
        )}
        <button
          type="button"
          className={mapButton}
          onClick={onToggleExpanded}
          aria-pressed={expanded}
          title={expanded ? "Exit full view (Esc)" : "Expand the map"}
        >
          {expanded ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          {expanded ? "Exit full view" : "Expand"}
        </button>
      </div>
    </MapControl>
  );
}

function formatTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-IN");
}

function samePosition(a, b) {
  return a && b && a.lat === b.lat && a.lng === b.lng;
}

function nearestPoint(points, target) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const point of points) {
    const position = toLatLng(point);
    if (!position) continue;
    const distance = distanceMeters(target, position);
    if (distance < nearestDistance) {
      nearest = point;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/**
 * Trip map: approved route, GPS trail (history plus live readings, all passed in
 * `gpsPoints`), dealer zone, start/destination and the live truck. It keeps no
 * trip data of its own, so it can stay mounted while the page updates it.
 */
export function TripMap({
  gpsPoints = [],
  approvedRoute,
  dealer,
  clientZoneKm,
  onSelectPoint,
  currentLocation,
  playbackPoint,
  unloadingRecords = [],
  isActive = false,
}) {
  const [openInfo, setOpenInfo] = useState(null);
  const toggleInfo = (key) => setOpenInfo((current) => (current === key ? null : key));

  const positions = useMemo(() => gpsPoints.map(toLatLng).filter(Boolean), [gpsPoints]);
  const routePositions = useMemo(() => {
    const coordinates = approvedRoute?.route?.geometry?.coordinates;
    return Array.isArray(coordinates) ? coordinates.map(fromGeoJsonCoordinates).filter(Boolean) : [];
  }, [approvedRoute]);
  const from = useMemo(
    () => fromGeoJsonCoordinates(approvedRoute?.from?.location?.coordinates),
    [approvedRoute],
  );
  const to = useMemo(
    () =>
      fromGeoJsonCoordinates(dealer?.location?.coordinates) ??
      fromGeoJsonCoordinates(approvedRoute?.to?.location?.coordinates),
    [approvedRoute, dealer],
  );

  const dealerZoneRadiusMeters = Number(clientZoneKm) * 1000;
  const hasDealerZone = Boolean(to) && Number.isFinite(dealerZoneRadiusMeters) && dealerZoneRadiusMeters > 0;

  const activeMarker = isValidLatLng(currentLocation) ? currentLocation : null;
  const activePosition = toLatLng(activeMarker);
  const replayMarker = isValidLatLng(playbackPoint) ? playbackPoint : null;
  const replayPosition = toLatLng(replayMarker);
  const hasSeparateReplayMarker = replayPosition && !samePosition(replayPosition, activePosition);


  const fitPoints = useMemo(
    () => [
      ...positions,
      ...routePositions,
      ...(from ? [from] : []),
      ...(to ? [to] : []),
      ...(hasDealerZone ? circleCorners(to, dealerZoneRadiusMeters) : []),
      ...unloadingRecords.filter((record) => record.position).map((record) => record.position),
    ],
    [positions, routePositions, from, to, hasDealerZone, dealerZoneRadiusMeters, unloadingRecords],
  );
  const unloadingGroups = useMemo(() => groupUnloadingPoints(unloadingRecords), [unloadingRecords]);

  // Full view: the map fills the window; Esc or the backdrop closes it.
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setExpanded(false);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  const selectNearest = (event) => {
    setOpenInfo(null);
    const latLng = event.detail?.latLng;
    if (!latLng) return;
    // gpsPoints already includes the live readings (the page adds them as they arrive).
    const point = nearestPoint(gpsPoints, latLng);
    if (point) onSelectPoint?.(point);
  };


  return (
    <>
    {expanded && (
      <div className="fixed inset-0 z-[1600] bg-slate-950/50" aria-hidden="true" onClick={() => setExpanded(false)} />
    )}
    <div
      className={
        expanded
          ? "fixed inset-3 z-[1601] flex flex-col overflow-hidden rounded-xl border border-border/70 bg-card shadow-2xl sm:inset-6"
          : "overflow-hidden rounded-xl border border-border/70 bg-card"
      }
      role={expanded ? "dialog" : undefined}
      aria-modal={expanded || undefined}
      aria-label={expanded ? "Trip map, full view" : undefined}
    >
      <GoogleMapsProvider fallbackClassName={expanded ? "min-h-0 flex-1" : MAP_HEIGHT}>
        <Map
          className={`${expanded ? "min-h-0 flex-1" : MAP_HEIGHT} w-full`}
          mapId={GOOGLE_MAPS_MAP_ID}
          defaultCenter={positions[0] || routePositions[0] || DEFAULT_CENTER}
          defaultZoom={7}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          cameraControl={false}
          fullscreenControl={false}
          clickableIcons={false}
          onClick={selectNearest}
        >
          <FitTripBounds points={fitPoints} currentLocation={activePosition} isActive={isActive} />
          <MapButtons
            currentLocation={isActive ? activePosition : null}
            expanded={expanded}
            onToggleExpanded={() => setExpanded((value) => !value)}
          />

          {routePositions.length > 1 && (
            <Polyline
              path={routePositions}
              strokeColor="#16a34a"
              strokeWeight={5}
              strokeOpacity={0.9}
              clickable={false}
            />
          )}
          {positions.length > 1 && (
            <Polyline
              path={positions}
              strokeColor="#2563eb"
              strokeWeight={5}
              strokeOpacity={0.92}
              clickable={false}
            />
          )}

          {hasDealerZone && (
            <Circle
              center={to}
              radius={dealerZoneRadiusMeters}
              strokeColor="#ef4444"
              strokeWeight={2.5}
              fillColor="#fca5a5"
              fillOpacity={0.38}
              clickable={false}
            />
          )}

          {from && (
            <AdvancedMarker position={from} title="Trip start" onClick={() => toggleInfo("from")}>
              <Dot color="#16a34a" />
            </AdvancedMarker>
          )}
          {to && (
            <AdvancedMarker position={to} title="Destination" onClick={() => toggleInfo("to")}>
              <Dot color="#dc2626" />
            </AdvancedMarker>
          )}
          {activePosition && (
            <AdvancedMarker
              position={activePosition}
              title="Latest truck location"
              zIndex={1000}
              onClick={() => toggleInfo("truck")}
            >
              <TruckIcon heading={activeMarker.heading} />
            </AdvancedMarker>
          )}
          {hasSeparateReplayMarker && (
            <AdvancedMarker
              position={replayPosition}
              title="Selected GPS point"
              zIndex={900}
              onClick={() => toggleInfo("replay")}
            >
              <Dot color="#7c3aed" ring={3} />
            </AdvancedMarker>
          )}

          {unloadingGroups.map((group) => (
            <AdvancedMarker
              key={group.key}
              position={group.position}
              title={
                group.items.length === 1
                  ? `Unloading ${group.items[0].number}`
                  : `${group.items.length} unloadings here (${groupLabel(group.items)})`
              }
              // Above the truck and the selected-point dot, so it is never hidden.
              zIndex={1100}
              onClick={() => toggleInfo(group.key)}
            >
              {/* A pin: the tip marks the unloading spot, the label sits above it. */}
              <span className="flex flex-col items-center drop-shadow-md">
                <span className="flex h-7 items-center gap-1 rounded-full border-2 border-white bg-amber-500 px-2 text-xs font-bold text-white">
                  <PackageOpen className="size-3.5" />
                  {groupLabel(group.items)}
                </span>
                <span className="-mt-px h-0 w-0 border-x-[6px] border-t-[8px] border-x-transparent border-t-amber-500" />
              </span>
            </AdvancedMarker>
          ))}
          {unloadingGroups.map((group) =>
            openInfo === group.key ? (
              <InfoWindow
                key={group.key}
                position={group.position}
                pixelOffset={[0, -38]}
                headerContent={
                  <strong>
                    {group.items.length === 1
                      ? `Unloading ${group.items[0].number}`
                      : `${group.items.length} unloadings at this spot`}
                  </strong>
                }
                onCloseClick={() => setOpenInfo(null)}
              >
                <div className="max-h-80 space-y-3 overflow-y-auto">
                  {group.items.map((record) => (
                    <section key={record.key} className="border-b border-slate-200 pb-3 last:border-0 last:pb-0">
                      {group.items.length > 1 && (
                        <p className="mb-1 text-xs font-bold text-amber-700">Unloading {record.number}</p>
                      )}
                      <UnloadingDetails record={record} formatTime={formatTime} />
                    </section>
                  ))}
                </div>
              </InfoWindow>
            ) : null,
          )}

          {openInfo === "from" && from && (
            <InfoWindow position={from} pixelOffset={[0, -10]} onCloseClick={() => setOpenInfo(null)}>
              <strong>Trip start · {approvedRoute?.from?.name || "Factory"}</strong>
              <br />
              {from.lat.toFixed(6)}, {from.lng.toFixed(6)}
            </InfoWindow>
          )}
          {openInfo === "to" && to && (
            <InfoWindow position={to} pixelOffset={[0, -10]} onCloseClick={() => setOpenInfo(null)}>
              <strong>Destination · {dealer?.dealerName || approvedRoute?.to?.name || "Dealer"}</strong>
              <br />
              {to.lat.toFixed(6)}, {to.lng.toFixed(6)}
              {hasDealerZone && (
                <>
                  <br />
                  Client zone: {Number(clientZoneKm)} km radius
                </>
              )}
            </InfoWindow>
          )}
          {openInfo === "truck" && activePosition && (
            <InfoWindow position={activePosition} pixelOffset={[0, -18]} onCloseClick={() => setOpenInfo(null)}>
              <strong>Latest truck location</strong>
              <br />
              {formatTime(activeMarker.recordedAt)}
              <br />
              Speed: {Number(activeMarker.speedKmph || 0).toFixed(1)} km/h
              <br />
              Heading: {Number(activeMarker.heading || 0).toFixed(0)}°
            </InfoWindow>
          )}
          {openInfo === "replay" && hasSeparateReplayMarker && (
            <InfoWindow position={replayPosition} pixelOffset={[0, -10]} onCloseClick={() => setOpenInfo(null)}>
              <strong>Selected GPS point</strong>
              <br />
              {formatTime(replayMarker.recordedAt)}
              <br />
              Speed: {Number(replayMarker.speedKmph || 0).toFixed(1)} km/h
            </InfoWindow>
          )}
        </Map>
      </GoogleMapsProvider>
      <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border px-4 py-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2"><i className="size-2.5 rounded-full bg-emerald-600" />Start</span>
        <span className="inline-flex items-center gap-2"><i className="size-2.5 rounded-full bg-red-600" />Destination</span>
        {hasDealerZone && (
          <span className="inline-flex items-center gap-2">
            <i className="size-3 rounded-full border border-red-500 bg-red-300/70" />
            Dealer zone · {Number(clientZoneKm)} km
          </span>
        )}
        <span className="inline-flex items-center gap-2"><i className="h-0.5 w-5 bg-blue-600" />Actual GPS trail</span>
        <span className="inline-flex items-center gap-2"><i className="h-0.5 w-5 bg-green-600" />Approved route</span>
        {unloadingRecords.some((record) => record.position) && (
          <span className="inline-flex items-center gap-2"><PackageOpen className="size-3.5 text-amber-500" />Unloading point</span>
        )}
        {isActive && (
          <span className="inline-flex items-center gap-2">
            <svg className="size-4" viewBox="0 0 32 32" aria-hidden="true">
              <path fill="#0f766e" d="M3 7h17a2 2 0 0 1 2 2v4h4l4 5v7h-3.2a4 4 0 0 1-7.6 0h-8.4a4 4 0 0 1-7.6 0H2V9a2 2 0 0 1 1-2Z" />
              <path fill="#fff" d="M23 15v4h5l-3.2-4zM5 10h13v7H5z" />
              <circle cx="10" cy="24" r="2.3" fill="#334155" />
              <circle cx="23" cy="24" r="2.3" fill="#334155" />
            </svg>
            Latest truck position
          </span>
        )}
      </div>
    </div>
    </>
  );
}
