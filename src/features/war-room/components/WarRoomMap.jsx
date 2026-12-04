
import { useEffect, useMemo } from "react";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";

const truckIcon = L.divIcon({
  className: "war-room-truck-marker",
  html: '<span class="war-room-truck-marker__dot"><span></span></span>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const selectedTruckIcon = L.divIcon({
  className: "war-room-truck-marker war-room-truck-marker--selected",
  html: '<span class="war-room-truck-marker__dot"><span></span></span>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

function validLocation(location) {
  return (
    Number.isFinite(Number(location?.lat)) &&
    Number.isFinite(Number(location?.lng)) &&
    Math.abs(Number(location.lat)) <= 90 &&
    Math.abs(Number(location.lng)) <= 180
  );
}

function FitMapToTrucks({ points, truckIdsKey }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 1) {
      map.flyTo(points[0], Math.max(map.getZoom(), 12), {
        duration: 0.6,
      });
    } else if (points.length > 1) {
      map.flyToBounds(points, {
        padding: [48, 48],
        maxZoom: 12,
        duration: 0.6,
      });
    }
  }, [map, truckIdsKey]);

  return null;
}

function formatTime(value) {
  if (!value) return "Location time unavailable";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Location time unavailable"
    : date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

export function WarRoomMap({
  trucks,
  selectedTruckId,
  onSelectTruck,
}) {
  const locatedTrucks = useMemo(
    () => trucks.filter((item) => validLocation(item.location)),
    [trucks],
  );

  const points = useMemo(
    () =>
      locatedTrucks.map((item) => [
        Number(item.location.lat),
        Number(item.location.lng),
      ]),
    [locatedTrucks],
  );

  const truckIdsKey = useMemo(
    () =>
      locatedTrucks
        .map((item) =>
          String(item.truck?._id ?? item.truck?.truckNumber),
        )
        .sort()
        .join("|"),
    [locatedTrucks],
  );

  return (
    <div className="relative h-[430px] overflow-hidden rounded-xl border border-border bg-secondary/40 sm:h-[560px] xl:h-[calc(100vh-19rem)] xl:min-h-[520px]">
      <MapContainer
        center={[20.5937, 78.9629]}
        zoom={5}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitMapToTrucks
          points={points}
          truckIdsKey={truckIdsKey}
        />

        {locatedTrucks.map((item) => {
          const truckId = String(
            item.truck?._id ?? item.truck?.truckNumber,
          );

          const isSelected =
            truckId === String(selectedTruckId);

          return (
            <Marker
              key={truckId}
              position={[
                Number(item.location.lat),
                Number(item.location.lng),
              ]}
              icon={
                isSelected ? selectedTruckIcon : truckIcon
              }
              eventHandlers={{
                click: () => onSelectTruck(truckId),
              }}
            >
              <Popup>
                <div className="min-w-40">
                  <p className="font-semibold">
                    {item.truck?.truckNumber ?? "Unknown truck"}
                  </p>

                  <p className="text-xs text-slate-600">
                    {item.activeTrip?.dcNumber
                      ? `DC ${item.activeTrip.dcNumber}`
                      : "Active trip"}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {formatTime(item.location.recordedAt)}
                  </p>

                  <button
                    type="button"
                    className="mt-2 text-xs font-semibold text-blue-700"
                    onClick={() => onSelectTruck(truckId)}
                  >
                    View truck details
                  </button>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      <div className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-lg border border-border/80 bg-card/95 px-3 py-2 text-xs text-muted-foreground shadow-sm backdrop-blur">
        {locatedTrucks.length} of {trucks.length} trucks have GPS coordinates
      </div>
    </div>
  );
}
