// Small Google Maps helpers shared by the map components.

const METERS_PER_DEGREE_LAT = 111320;
const EARTH_RADIUS_METERS = 6371008.8;

/** True for a { lat, lng } whose values are real coordinates (numbers or numeric strings). */
export function isValidLatLng(point) {
  if (point?.lat == null || point?.lng == null || point.lat === "" || point.lng === "") {
    return false;
  }
  const lat = Number(point.lat);
  const lng = Number(point.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

/** A { lat, lng } of numbers, or null when the point is not a valid coordinate. */
export function toLatLng(point) {
  return isValidLatLng(point) ? { lat: Number(point.lat), lng: Number(point.lng) } : null;
}

/** A GeoJSON [lng, lat] pair as { lat, lng }, or null. */
export function fromGeoJsonCoordinates(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  return toLatLng({ lat: coordinates[1], lng: coordinates[0] });
}

/** Great-circle distance in meters between two { lat, lng } points. */
export function distanceMeters(a, b) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The two corners of the box that contains a circle, so fitting the map shows the whole circle. */
export function circleCorners(center, radiusMeters) {
  if (!center || !(radiusMeters > 0)) return [];
  const latDelta = radiusMeters / METERS_PER_DEGREE_LAT;
  const lngDelta =
    radiusMeters /
    (METERS_PER_DEGREE_LAT * Math.max(Math.abs(Math.cos((center.lat * Math.PI) / 180)), 0.01));
  return [
    { lat: center.lat - latDelta, lng: center.lng - lngDelta },
    { lat: center.lat + latDelta, lng: center.lng + lngDelta },
  ];
}

/**
 * Shows every point on the map. One point is centred at `singleZoom`; for several,
 * the zoom is capped at `maxZoom` (Google's fitBounds has no cap of its own).
 * Returns false when there was nothing to fit.
 */
export function fitMapToPoints(map, points, { padding = 36, maxZoom = 15, singleZoom = 14 } = {}) {
  const valid = points.filter(isValidLatLng);
  if (!map || !window.google?.maps || valid.length === 0) return false;
  if (valid.length === 1) {
    map.setCenter(valid[0]);
    map.setZoom(singleZoom);
    return true;
  }
  const bounds = new window.google.maps.LatLngBounds();
  valid.forEach((point) => bounds.extend(point));
  map.fitBounds(bounds, padding);
  window.google.maps.event.addListenerOnce(map, "idle", () => {
    if ((map.getZoom() ?? 0) > maxZoom) map.setZoom(maxZoom);
  });
  return true;
}

/** Pans to a point, zooming in to at least `minZoom`. */
export function focusMapOn(map, point, minZoom = 15) {
  if (!map || !point) return;
  map.panTo(point);
  if ((map.getZoom() ?? 0) < minZoom) map.setZoom(minZoom);
}
