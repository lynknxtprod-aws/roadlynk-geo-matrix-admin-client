import { useEffect } from "react";
import { AdvancedMarker, Map, useMap } from "@vis.gl/react-google-maps";
import { GoogleMapsProvider, GOOGLE_MAPS_MAP_ID } from "@/shared/lib/maps/GoogleMapsProvider.jsx";

const SELECTED = { strokeColor: "#dc2626", strokeOpacity: 0.95, strokeWeight: 6, zIndex: 2 };
const ALTERNATIVE = { strokeColor: "#64748b", strokeOpacity: 0.6, strokeWeight: 4, zIndex: 1 };

/** Draws each route as a Google Maps polyline (the selected one on top) and fits the map to them. */
function RouteLines({ routes, selectedIndex, from, to, onSelect }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !window.google?.maps) return undefined;
    const lines = routes.map((route, index) => {
      const line = new window.google.maps.Polyline({
        map,
        path: route.points || [],
        clickable: Boolean(onSelect),
        ...(index === selectedIndex ? SELECTED : ALTERNATIVE),
      });
      if (onSelect) line.addListener("click", () => onSelect(index));
      return line;
    });
    return () => lines.forEach((line) => line.setMap(null));
  }, [map, routes, selectedIndex, onSelect]);

  useEffect(() => {
    if (!map || !window.google?.maps) return;
    const points = [from, to, ...routes.flatMap((route) => route.points || [])].filter(Boolean);
    if (points.length > 1) {
      const bounds = new window.google.maps.LatLngBounds();
      points.forEach((point) => bounds.extend(point));
      map.fitBounds(bounds, 48);
    } else if (points.length === 1) {
      map.setCenter(points[0]);
      map.setZoom(13);
    }
    // Refit only when the routes or endpoints change, not when another route is selected.
  }, [map, routes, from?.lat, from?.lng, to?.lat, to?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

function Pin({ color, label }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-white py-0.5 pl-0.5 pr-2 text-[11px] font-bold text-slate-800 shadow-md">
      <span className="block size-3.5 rounded-full border-2 border-white" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

/** Google map of a lane: factory (green) to dealer (red), with the calculated road routes. Click a grey route to select it. */
export function LaneRouteMap({ routes = [], selectedIndex = 0, from, to, onSelect, height = "h-[390px]" }) {
  return (
    <div className="overflow-hidden rounded-[6px] border border-slate-200">
      <GoogleMapsProvider fallbackClassName={height}>
        <Map
          className={`${height} w-full`}
          mapId={GOOGLE_MAPS_MAP_ID}
          defaultCenter={from ?? { lat: 13.0827, lng: 80.2707 }}
          defaultZoom={7}
          // No Google controls on the map; scroll with Ctrl/⌘ (or pinch) to zoom.
          disableDefaultUI
          gestureHandling="cooperative"
          clickableIcons={false}
        >
          <RouteLines routes={routes} selectedIndex={selectedIndex} from={from} to={to} onSelect={onSelect} />
          {from && (
            <AdvancedMarker position={from} title="Factory">
              <Pin color="#16a34a" label="Factory" />
            </AdvancedMarker>
          )}
          {to && (
            <AdvancedMarker position={to} title="Dealer">
              <Pin color="#dc2626" label="Dealer" />
            </AdvancedMarker>
          )}
        </Map>
      </GoogleMapsProvider>
    </div>
  );
}
