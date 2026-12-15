import { useEffect, useMemo, useState } from "react";
import { AdvancedMarker, InfoWindow, Map, useMap } from "@vis.gl/react-google-maps";

import { GoogleMapsProvider, GOOGLE_MAPS_MAP_ID } from "@/shared/lib/maps/GoogleMapsProvider.jsx";
import { fitMapToPoints, toLatLng } from "@/shared/lib/maps/mapGeometry.js";

const INDIA_CENTER = { lat: 20.5937, lng: 78.9629 };
const MAP_HEIGHT = "h-[430px] sm:h-[560px] xl:h-[calc(100vh-19rem)] xl:min-h-[520px]";

/** Refits the map whenever the set of trucks changes (not on every position update). */
function FitMapToTrucks({ points, truckIdsKey }) {
  const map = useMap();
  useEffect(() => {
    fitMapToPoints(map, points, { padding: 48, maxZoom: 12, singleZoom: 12 });
  }, [map, truckIdsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function TruckDot({ selected }) {
  return (
    <span
      className={`grid place-items-center rounded-full border-2 border-white shadow-md transition-transform ${
        selected ? "size-9 bg-red-600 ring-4 ring-red-600/25" : "size-[30px] bg-blue-600"
      }`}
    >
      <span className="size-2.5 rounded-full bg-white" />
    </span>
  );
}

function formatTime(value) {
  if (!value) return "Location time unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Location time unavailable"
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

const truckKey = (item) => String(item.truck?._id ?? item.truck?.truckNumber);

export function WarRoomMap({ trucks, selectedTruckId, onSelectTruck }) {
  const [infoTruckId, setInfoTruckId] = useState(null);

  const locatedTrucks = useMemo(
    () =>
      trucks
        .map((item) => ({ item, position: toLatLng(item.location) }))
        .filter(({ position }) => position),
    [trucks],
  );
  const points = useMemo(() => locatedTrucks.map(({ position }) => position), [locatedTrucks]);
  const truckIdsKey = useMemo(
    () => locatedTrucks.map(({ item }) => truckKey(item)).sort().join("|"),
    [locatedTrucks],
  );
  const infoTruck = locatedTrucks.find(({ item }) => truckKey(item) === infoTruckId);

  return (
    <div className={`relative overflow-hidden rounded-xl border border-border bg-secondary/40 ${MAP_HEIGHT}`}>
      <GoogleMapsProvider fallbackClassName="h-full">
        <Map
          className="h-full w-full"
          mapId={GOOGLE_MAPS_MAP_ID}
          defaultCenter={INDIA_CENTER}
          defaultZoom={5}
          gestureHandling="greedy"
          streetViewControl={false}
          clickableIcons={false}
          onClick={() => setInfoTruckId(null)}
        >
          <FitMapToTrucks points={points} truckIdsKey={truckIdsKey} />

          {locatedTrucks.map(({ item, position }) => {
            const truckId = truckKey(item);
            const selected = truckId === String(selectedTruckId);
            return (
              <AdvancedMarker
                key={truckId}
                position={position}
                title={item.truck?.truckNumber}
                zIndex={selected ? 1000 : undefined}
                onClick={() => {
                  setInfoTruckId(truckId);
                  onSelectTruck(truckId);
                }}
              >
                <TruckDot selected={selected} />
              </AdvancedMarker>
            );
          })}

          {infoTruck && (
            <InfoWindow
              position={infoTruck.position}
              pixelOffset={[0, -18]}
              onCloseClick={() => setInfoTruckId(null)}
            >
              <div className="min-w-40">
                <p className="font-semibold">{infoTruck.item.truck?.truckNumber ?? "Unknown truck"}</p>
                <p className="text-xs text-slate-600">
                  {infoTruck.item.activeTrip?.dcNumber ? `DC ${infoTruck.item.activeTrip.dcNumber}` : "Active trip"}
                </p>
                <p className="mt-1 text-xs text-slate-500">{formatTime(infoTruck.item.location.recordedAt)}</p>
                <button
                  type="button"
                  className="mt-2 text-xs font-semibold text-blue-700"
                  onClick={() => onSelectTruck(infoTruckId)}
                >
                  View truck details
                </button>
              </div>
            </InfoWindow>
          )}
        </Map>
      </GoogleMapsProvider>

      <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-border/80 bg-card/95 px-3 py-2 text-xs text-muted-foreground shadow-sm backdrop-blur">
        {locatedTrucks.length} of {trucks.length} trucks have GPS coordinates
      </div>
    </div>
  );
}
