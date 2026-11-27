const VALHALLA_BASE_URL = (
  import.meta.env?.VITE_VALHALLA_BASE_URL ||
  "https://valhalla1.openstreetmap.de"
).replace(/\/$/, "");
const CLIENT_ID = import.meta.env?.VITE_VALHALLA_CLIENT_ID || "roadlynk-admin";

function decodePolyline6(encoded) {
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    const deltaLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    const deltaLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;
    points.push({ lat: lat / 1e6, lng: lng / 1e6 });
  }
  return points;
}

function extractVia(route) {
  const names = [];
  for (const leg of route.legs || []) {
    for (const step of leg.steps || []) {
      const name = step.name || step.ref;
      if (name && !names.includes(name)) names.push(name);
    }
  }
  return names.slice(0, 8).join(", ");
}

function normalizeRoute(route, option, optionsCount) {
  const geometry = route.geometry;
  let points = [];
  if (geometry?.type === "LineString" && Array.isArray(geometry.coordinates)) {
    points = geometry.coordinates.map(([lng, lat]) => ({
      lat: Number(lat),
      lng: Number(lng),
    }));
  } else if (typeof geometry === "string") {
    points = decodePolyline6(geometry);
  }
  if (points.length < 2)
    throw new Error("Valhalla returned a route without usable road geometry.");
  // The Lane API accepts at most 20,000 points. Preserve both endpoints while
  // evenly reducing unusually dense route geometry before sending it to the API.
  if (points.length > 20000) {
    const source = points;
    const lastIndex = source.length - 1;
    points = Array.from(
      { length: 20000 },
      (_, index) => source[Math.round((index * lastIndex) / 19999)],
    );
  }
  return {
    distanceMeters: Number(route.distance),
    durationSeconds: Number(route.duration),
    via: extractVia(route),
    option,
    optionsCount,
    points,
  };
}

export async function getTruckRouteAlternatives(from, to, { signal } = {}) {
  const payload = {
    locations: [
      { lat: Number(from.lat), lon: Number(from.lng), type: "break" },
      { lat: Number(to.lat), lon: Number(to.lng), type: "break" },
    ],
    costing: "truck",
    units: "kilometers",
    format: "osrm",
    shape_format: "geojson",
    directions_type: "instructions",
    alternates: 2,
  };

  const response = await fetch(`${VALHALLA_BASE_URL}/route`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-Client-Id": CLIENT_ID,
    },
    body: JSON.stringify(payload),
    signal,
  });

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      result?.error ||
        result?.status_message ||
        `Routing request failed (HTTP ${response.status}).`,
    );
  }

  const routes = Array.isArray(result?.routes) ? result.routes : [];
  if (!routes.length) {
    throw new Error(
      result?.status_message ||
        "Valhalla could not find a truck route between these locations.",
    );
  }

  return routes.map((route, index) =>
    normalizeRoute(route, index + 1, routes.length),
  );
}
