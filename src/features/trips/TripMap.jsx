import { useEffect, useMemo, useRef, useState } from "react";
import { divIcon } from "leaflet";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";

function truckIconForHeading(heading) {
  const degrees = Number(heading);
  const rotation = Number.isFinite(degrees) ? degrees : 0;
  return divIcon({
    className: "",
    html: `<div style="width:36px;height:36px;display:grid;place-items:center;border:2px solid #fff;border-radius:50%;background:#fff;box-shadow:0 1px 5px #0006;transform:rotate(${rotation}deg)"><svg viewBox="0 0 32 32" width="27" height="27" aria-hidden="true"><path fill="#0f766e" d="M3 7h17a2 2 0 0 1 2 2v4h4l4 5v7h-3.2a4 4 0 0 1-7.6 0h-8.4a4 4 0 0 1-7.6 0H2V9a2 2 0 0 1 1-2Z"/><path fill="#fff" d="M23 15v4h5l-3.2-4zM5 10h13v7H5z"/><circle cx="10" cy="24" r="2.3" fill="#334155"/><circle cx="23" cy="24" r="2.3" fill="#334155"/></svg></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
}

function validPoint(point) {
  if (
    point?.lat == null ||
    point?.lng == null ||
    point.lat === "" ||
    point.lng === ""
  ) {
    return false;
  }
  return Number.isFinite(Number(point?.lat)) &&
    Number.isFinite(Number(point?.lng)) &&
    Math.abs(Number(point.lat)) <= 90 &&
    Math.abs(Number(point.lng)) <= 180;
}

function NearestGpsPointSelector({ points, onSelectPoint }) {
  const map = useMap();
  useMapEvents({
    click(event) {
      let nearestPoint = null;
      let nearestDistance = Infinity;
      for (const point of points) {
        if (!validPoint(point)) continue;
        const distance = map.distance(event.latlng, [
          Number(point.lat),
          Number(point.lng),
        ]);
        if (distance < nearestDistance) {
          nearestPoint = point;
          nearestDistance = distance;
        }
      }
      if (nearestPoint) onSelectPoint?.(nearestPoint);
    },
  });
  return null;
}

function FitTripBounds({
  positions,
  routePositions,
  from,
  to,
  dealerZoneRadiusMeters,
  currentLocation,
  isActive,
}) {
  const map = useMap();
  const hasFittedTripRef = useRef(false);
  const centeredOnTruckRef = useRef(false);
  const dealerZoneBounds = [];

  if (to && dealerZoneRadiusMeters > 0) {
    const latitudeRadius = dealerZoneRadiusMeters / 111320;
    const longitudeRadius =
      dealerZoneRadiusMeters /
      (111320 *
        Math.max(Math.abs(Math.cos((to.lat * Math.PI) / 180)), 0.01));
    dealerZoneBounds.push(
      [to.lat - latitudeRadius, to.lng - longitudeRadius],
      [to.lat + latitudeRadius, to.lng + longitudeRadius],
    );
  }

  useEffect(() => {
    if (hasFittedTripRef.current) return;
    const bounds = [
      ...positions,
      ...routePositions,
      ...(from ? [[from.lat, from.lng]] : []),
      ...(to ? [[to.lat, to.lng]] : []),
      ...dealerZoneBounds,
    ].filter((point) => Array.isArray(point) && point.every(Number.isFinite));
    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
      hasFittedTripRef.current = true;
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 14);
      hasFittedTripRef.current = true;
    }
  }, [map, positions, routePositions, from, to, dealerZoneRadiusMeters]);

  useEffect(() => {
    if (
      !isActive ||
      centeredOnTruckRef.current ||
      !validPoint(currentLocation)
    ) {
      return;
    }
    map.flyTo(
      [Number(currentLocation.lat), Number(currentLocation.lng)],
      Math.max(map.getZoom(), 15),
      { animate: true, duration: 0.8 },
    );
    centeredOnTruckRef.current = true;
  }, [map, currentLocation?.lat, currentLocation?.lng, isActive]);

  return null;
}

function RecenterTruckButton({ currentLocation, isActive }) {
  const map = useMap();
  if (!isActive || !validPoint(currentLocation)) return null;

  return (
    <button
      type="button"
      className="absolute right-3 top-3 z-[1000] rounded-md border border-border bg-card px-3 py-2 text-xs font-medium text-foreground shadow-md hover:bg-secondary"
      onClick={() =>
        map.flyTo(
          [Number(currentLocation.lat), Number(currentLocation.lng)],
          Math.max(map.getZoom(), 15),
          { animate: true, duration: 0.8 },
        )
      }
    >
      Recenter truck
    </button>
  );
}

function formatTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-IN");
}

function getDealerPoint(dealer) {
  const coordinates = dealer?.location?.coordinates;
  if (
    !Array.isArray(coordinates) ||
    coordinates.length < 2 ||
    coordinates[0] == null ||
    coordinates[1] == null ||
    coordinates[0] === "" ||
    coordinates[1] === ""
  ) {
    return null;
  }
  const point = { lat: Number(coordinates[1]), lng: Number(coordinates[0]) };
  return validPoint(point) ? point : null;
}

export function TripMap({
  gpsPoints = [],
  approvedRoute,
  dealer,
  clientZoneKm,
  onSelectPoint,
  currentLocation,
  playbackPoint,
  isActive = false,
}) {
  const positions = useMemo(
    () => gpsPoints.filter(validPoint).map((point) => [Number(point.lat), Number(point.lng)]),
    [gpsPoints],
  );
  const [liveGpsPositions, setLiveGpsPositions] = useState([]);
  const routePositions = useMemo(() => {
    const coordinates = approvedRoute?.route?.geometry?.coordinates;
    if (!Array.isArray(coordinates)) return [];
    return coordinates
      .filter((point) => Array.isArray(point) && point.length >= 2 && Number.isFinite(Number(point[0])) && Number.isFinite(Number(point[1])))
      .map(([lng, lat]) => [Number(lat), Number(lng)]);
  }, [approvedRoute]);
  const from = useMemo(() => {
    const coordinates = approvedRoute?.from?.location?.coordinates;
    if (Array.isArray(coordinates) && coordinates.length >= 2) {
      const point = { lat: Number(coordinates[1]), lng: Number(coordinates[0]) };
      return validPoint(point) ? point : null;
    }
    return null;
  }, [approvedRoute]);
  const to = useMemo(() => {
    const dealerPoint = getDealerPoint(dealer);
    if (dealerPoint) return dealerPoint;

    const coordinates = approvedRoute?.to?.location?.coordinates;
    if (Array.isArray(coordinates) && coordinates.length >= 2) {
      const point = { lat: Number(coordinates[1]), lng: Number(coordinates[0]) };
      return validPoint(point) ? point : null;
    }
    return null;
  }, [approvedRoute, dealer]);
  const dealerZoneRadiusMeters = Number(clientZoneKm) * 1000;
  const hasDealerZone =
    to && Number.isFinite(dealerZoneRadiusMeters) && dealerZoneRadiusMeters > 0;
  const center = positions[0] || routePositions[0] || [13.0827, 80.2707];
  const activeMarker = currentLocation && validPoint(currentLocation) ? currentLocation : null;
  const activeTruckIcon = useMemo(
    () => truckIconForHeading(activeMarker?.heading),
    [activeMarker?.heading],
  );
  const replayMarker = playbackPoint && validPoint(playbackPoint) ? playbackPoint : null;
  const hasSeparateReplayMarker =
    replayMarker &&
    (!activeMarker ||
      Number(replayMarker.lat) !== Number(activeMarker.lat) ||
      Number(replayMarker.lng) !== Number(activeMarker.lng));
  const selectablePoints = useMemo(
    () =>
      isActive && activeMarker
        ? [...gpsPoints, activeMarker]
        : gpsPoints,
    [gpsPoints, activeMarker, isActive],
  );
  useEffect(() => {
    if (!isActive) {
      setLiveGpsPositions((current) => (current.length ? [] : current));
      return;
    }
    if (!activeMarker) return;

    const livePosition = [Number(activeMarker.lat), Number(activeMarker.lng)];
    setLiveGpsPositions((current) => {
      const previousPosition = current.at(-1) || positions.at(-1);
      if (
        previousPosition &&
        previousPosition[0] === livePosition[0] &&
        previousPosition[1] === livePosition[1]
      ) {
        return current;
      }
      return [...current, livePosition];
    });
  }, [isActive, activeMarker?.lat, activeMarker?.lng, positions]);
  const liveTrailPositions = useMemo(() => {
    const historyTail = positions.at(-1);
    const trail = historyTail ? [historyTail] : [];
    for (const point of liveGpsPositions) {
      const previous = trail.at(-1);
      if (!previous || previous[0] !== point[0] || previous[1] !== point[1]) {
        trail.push(point);
      }
    }
    return trail;
  }, [positions, liveGpsPositions]);

  return (
    <div className="overflow-hidden rounded-xl border border-border/70 bg-card">
      <MapContainer center={center} zoom={7} scrollWheelZoom className="h-[540px] w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitTripBounds
          positions={positions}
          routePositions={routePositions}
          from={from}
          to={to}
          dealerZoneRadiusMeters={hasDealerZone ? dealerZoneRadiusMeters : 0}
          currentLocation={activeMarker}
          isActive={isActive}
        />
        <RecenterTruckButton
          currentLocation={activeMarker}
          isActive={isActive}
        />
        <NearestGpsPointSelector
          points={selectablePoints}
          onSelectPoint={onSelectPoint}
        />
        {routePositions.length > 1 && (
          <Polyline
            positions={routePositions}
            pathOptions={{ color: "#16a34a", weight: 5, opacity: 0.9 }}
          />
        )}
        {positions.length > 1 && (
          <Polyline
            positions={positions}
            pathOptions={{ color: "#2563eb", weight: 5, opacity: 0.92 }}
          />
        )}
        {liveTrailPositions.length > 1 && (
          <Polyline
            positions={liveTrailPositions}
            pathOptions={{ color: "#2563eb", weight: 5, opacity: 0.92 }}
          />
        )}
        {from && (
          <CircleMarker center={[from.lat, from.lng]} radius={9} pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#16a34a", fillOpacity: 1 }}>
            <Popup><strong>Trip start · {approvedRoute?.from?.name || "Factory"}</strong><br />{from.lat.toFixed(6)}, {from.lng.toFixed(6)}</Popup>
          </CircleMarker>
        )}
        {hasDealerZone && (
          <Circle
            center={[to.lat, to.lng]}
            radius={dealerZoneRadiusMeters}
            pathOptions={{
              color: "#ef4444",
              fillColor: "#fca5a5",
              fillOpacity: 0.38,
              weight: 2.5,
            }}
          />
        )}
        {to && (
          <CircleMarker center={[to.lat, to.lng]} radius={9} pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#dc2626", fillOpacity: 1 }}>
            <Popup>
              <strong>
                Destination · {dealer?.dealerName || approvedRoute?.to?.name || "Dealer"}
              </strong>
              <br />
              {to.lat.toFixed(6)}, {to.lng.toFixed(6)}
              {hasDealerZone && (
                <>
                  <br />
                  Client zone: {Number(clientZoneKm)} km radius
                </>
              )}
            </Popup>
          </CircleMarker>
        )}
        {activeMarker && (
          <Marker
            position={[Number(activeMarker.lat), Number(activeMarker.lng)]}
            icon={activeTruckIcon}
            zIndexOffset={1000}
          >
            <Popup>
              <strong>Latest truck location</strong><br />
              {formatTime(activeMarker.recordedAt)}<br />
              Speed: {Number(activeMarker.speedKmph || 0).toFixed(1)} km/h<br />
              Heading: {Number(activeMarker.heading || 0).toFixed(0)}°
            </Popup>
          </Marker>
        )}
        {hasSeparateReplayMarker && (
          <CircleMarker
            center={[Number(replayMarker.lat), Number(replayMarker.lng)]}
            radius={9}
            pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#7c3aed", fillOpacity: 1 }}
          >
            <Popup>
              <strong>Selected GPS point</strong><br />
              {formatTime(replayMarker.recordedAt)}<br />
              Speed: {Number(replayMarker.speedKmph || 0).toFixed(1)} km/h
            </Popup>
          </CircleMarker>
        )}
      </MapContainer>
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
  );
}
