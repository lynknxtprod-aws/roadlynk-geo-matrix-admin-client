import { useEffect } from "react";
import { MapContainer, TileLayer, Polyline, CircleMarker, Popup, useMap } from "react-leaflet";

function FitRouteBounds({ routes, from, to }) {
  const map = useMap();
  useEffect(() => {
    const points = [from, to, ...routes.flatMap((route) => route.points || [])]
      .filter(Boolean)
      .map((point) => [point.lat, point.lng]);
    if (points.length > 1) map.fitBounds(points, { padding: [32, 32], maxZoom: 14 });
    else if (points.length === 1) map.setView(points[0], 13);
  }, [map, routes, from?.lat, from?.lng, to?.lat, to?.lng]);
  return null;
}

export function LaneRouteMap({ routes = [], selectedIndex = 0, from, to, height = "h-[390px]" }) {
  const center = from ? [from.lat, from.lng] : [13.0827, 80.2707];
  return (
    <div className="overflow-hidden rounded-xl border border-border/70">
      <MapContainer center={center} zoom={7} scrollWheelZoom className={`${height} w-full`}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitRouteBounds routes={routes} from={from} to={to} />
        {routes.map((route, index) => (
          <Polyline
            key={`${route.option || index}-${index}`}
            positions={(route.points || []).map((point) => [point.lat, point.lng])}
            pathOptions={{
              color: index === selectedIndex ? "#0f766e" : "#64748b",
              weight: index === selectedIndex ? 6 : 4,
              opacity: index === selectedIndex ? 0.95 : 0.5,
              dashArray: index === selectedIndex ? undefined : "7 8",
            }}
          />
        ))}
        {from && (
          <CircleMarker center={[from.lat, from.lng]} radius={8} pathOptions={{ color: "#fff", weight: 2, fillColor: "#16a34a", fillOpacity: 1 }}>
            <Popup><strong>Factory</strong><br />{from.lat.toFixed(6)}, {from.lng.toFixed(6)}</Popup>
          </CircleMarker>
        )}
        {to && (
          <CircleMarker center={[to.lat, to.lng]} radius={8} pathOptions={{ color: "#fff", weight: 2, fillColor: "#dc2626", fillOpacity: 1 }}>
            <Popup><strong>Dealer</strong><br />{to.lat.toFixed(6)}, {to.lng.toFixed(6)}</Popup>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}
