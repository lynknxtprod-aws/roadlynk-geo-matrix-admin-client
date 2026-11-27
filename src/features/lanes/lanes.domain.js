export const LANE_PAGE_SIZE = 20;
export const ROUTE_PROVIDER = "valhalla";

export function endpointCoordinates(endpoint) {
  const coordinates = endpoint?.location?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  const [lng, lat] = coordinates.map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

export function laneRoutePoints(route) {
  const coordinates = route?.geometry?.coordinates;
  if (!Array.isArray(coordinates)) return [];
  return coordinates
    .filter((point) => Array.isArray(point) && point.length >= 2)
    .map(([lng, lat]) => ({ lat: Number(lat), lng: Number(lng) }))
    .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng));
}

export function formatDistanceKm(meters) {
  const value = Number(meters);
  return Number.isFinite(value) ? `${(value / 1000).toFixed(1)} km` : "—";
}

export function formatDuration(seconds) {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value < 0) return "—";
  const minutes = Math.round(value / 60);
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return hours ? `${hours}h ${remaining}m` : `${remaining} min`;
}

export function formatSapKm(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(2)} km` : "—";
}

export function laneInitials(from = "", to = "") {
  const first = String(from).trim().charAt(0) || "F";
  const second = String(to).trim().charAt(0) || "D";
  return `${first}${second}`.toUpperCase();
}

export function laneToRouteSelection(route, option = 1, optionsCount = 1) {
  const points = laneRoutePoints(route);
  if (points.length < 2) return null;
  return {
    distanceMeters: Number(route.distanceMeters),
    durationSeconds: Number(route.durationSeconds),
    via: route.via || "",
    option: Number(route.option || option),
    optionsCount: Number(route.optionsCount || optionsCount),
    points,
  };
}

export function toLaneRouteBody(route) {
  if (!route || !Array.isArray(route.points) || route.points.length < 2) {
    throw new Error("Calculate and select a road route before saving the lane.");
  }
  return {
    distanceMeters: Number(route.distanceMeters),
    durationSeconds: Number(route.durationSeconds),
    ...(route.via ? { via: route.via } : {}),
    option: Number(route.option),
    optionsCount: Number(route.optionsCount),
    points: route.points.map(({ lat, lng }) => ({ lat: Number(lat), lng: Number(lng) })),
  };
}

export function laneApiErrorMessage(error) {
  if (error?.duplicate === "lane") {
    return "A lane is already configured for this factory and dealer combination.";
  }
  return error?.message || "Unable to complete the lane request.";
}
