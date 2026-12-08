/**
 * Conversions between the geofence API format and Terra Draw GeoJSON features.
 *
 * API shape (what the PUT accepts):
 *   { shape: "circle",  center: { lat, lng }, radiusMeters }
 *   { shape: "polygon", points: [{ lat, lng }, ...] }        // open ring
 *
 * The reader also accepts the GeoJSON form the server returned for the
 * legacy zone ({ shape, geometry: { coordinates }, radiusMeters }), so the
 * editor keeps working whichever form GET returns.
 */

const EARTH_RADIUS_M = 6371008.8;
const CIRCLE_STEPS = 64;
// Must not exceed Terra Draw's coordinatePrecision (default 9).
const PRECISION = 9;

const toRad = (deg) => (deg * Math.PI) / 180;
const toDeg = (rad) => (rad * 180) / Math.PI;
const round = (value) => Number(value.toFixed(PRECISION));

const isLatLng = (point) =>
  point &&
  Number.isFinite(point.lat) &&
  Number.isFinite(point.lng) &&
  point.lat >= -90 &&
  point.lat <= 90 &&
  point.lng >= -180 &&
  point.lng <= 180;

function samePoint(a, b) {
  return a[0] === b[0] && a[1] === b[1];
}

export function distanceMeters(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

function destination(center, distance, bearingDeg) {
  const angular = distance / EARTH_RADIUS_M;
  const bearing = toRad(bearingDeg);
  const lat1 = toRad(center.lat);
  const lng1 = toRad(center.lng);
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angular) +
      Math.cos(lat1) * Math.sin(angular) * Math.cos(bearing),
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angular) * Math.cos(lat1),
      Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { lat: toDeg(lat2), lng: toDeg(lng2) };
}

/** Normalise one shape from the API into the PUT format, or null if unusable. */
export function normalizeShape(item) {
  if (!item) return null;

  if (item.shape === "circle") {
    const coords = item.geometry?.coordinates;
    const center = item.center
      ? { lat: Number(item.center.lat), lng: Number(item.center.lng) }
      : Array.isArray(coords)
        ? { lat: Number(coords[1]), lng: Number(coords[0]) }
        : null;
    const radiusMeters = Number(item.radiusMeters);
    if (!isLatLng(center) || !(radiusMeters > 0)) return null;
    return { shape: "circle", center, radiusMeters };
  }

  if (item.shape === "polygon") {
    let points = Array.isArray(item.points)
      ? item.points.map((p) => ({ lat: Number(p.lat), lng: Number(p.lng) }))
      : (item.geometry?.coordinates?.[0] ?? []).map(([lng, lat]) => ({
          lat: Number(lat),
          lng: Number(lng),
        }));
    if (points.length > 1) {
      const first = points[0];
      const last = points[points.length - 1];
      if (first.lat === last.lat && first.lng === last.lng) points = points.slice(0, -1);
    }
    if (points.length < 3 || !points.every(isLatLng)) return null;
    return { shape: "polygon", points };
  }

  return null;
}

/** Read factory.geofences into flat shape lists for the editor. */
export function readGeofences(factory) {
  const geofences = factory?.geofences ?? {};
  const factoryZones = Array.isArray(geofences.factory) ? geofences.factory : [];
  const factoryShapes = factoryZones
    .flatMap((zone) => zone?.shapes ?? [])
    .map(normalizeShape)
    .filter(Boolean);
  const weighbridge =
    (geofences.weighbridge?.shapes ?? []).map(normalizeShape).find(Boolean) ?? null;
  return { factory: factoryShapes, weighbridge };
}

/** Build the PUT /geofences body: one zone per factory shape, one weighbridge. */
export function buildGeofencesPayload({ factory, weighbridge }) {
  return {
    geofences: {
      factory: factory.map((shape) => ({ shapes: [shape] })),
      weighbridge: { shapes: weighbridge ? [weighbridge] : [] },
    },
  };
}

export function shapeToFeature(shape, zoneType) {
  if (shape.shape === "circle") {
    const ring = [];
    for (let i = 0; i < CIRCLE_STEPS; i += 1) {
      const point = destination(shape.center, shape.radiusMeters, (i * 360) / CIRCLE_STEPS);
      ring.push([round(point.lng), round(point.lat)]);
    }
    ring.push(ring[0]);
    return {
      type: "Feature",
      geometry: { type: "Polygon", coordinates: [ring] },
      properties: {
        mode: "circle",
        radiusKilometers: shape.radiusMeters / 1000,
        zoneType,
      },
    };
  }

  const ring = shape.points.map((p) => [round(p.lng), round(p.lat)]);
  ring.push(ring[0]);
  return {
    type: "Feature",
    geometry: { type: "Polygon", coordinates: [ring] },
    properties: { mode: "polygon", zoneType },
  };
}

/** Convert a Terra Draw polygon/rectangle/circle feature back to the API format. */
export function featureToShape(feature) {
  const ring = feature?.geometry?.coordinates?.[0] ?? [];
  const open = ring.length > 1 && samePoint(ring[0], ring[ring.length - 1]) ? ring.slice(0, -1) : ring;
  if (!open.length) return null;

  if (feature.properties?.mode === "circle") {
    // The circle is a regular polygon around its centre, so the vertex mean is
    // the centre. This stays correct after the shape has been moved.
    const center = {
      lat: open.reduce((sum, p) => sum + p[1], 0) / open.length,
      lng: open.reduce((sum, p) => sum + p[0], 0) / open.length,
    };
    const radiusKm = Number(feature.properties.radiusKilometers);
    const radiusMeters = radiusKm > 0
      ? radiusKm * 1000
      : distanceMeters(center, { lat: open[0][1], lng: open[0][0] });
    return {
      shape: "circle",
      center: { lat: round(center.lat), lng: round(center.lng) },
      radiusMeters: Math.max(1, Math.round(radiusMeters)),
    };
  }

  return {
    shape: "polygon",
    points: open.map(([lng, lat]) => ({ lat, lng })),
  };
}

export function shapeIsValid(shape) {
  return normalizeShape(shape) !== null;
}

/** Corner points that enclose a shape, for fitting the map to it. */
export function shapeExtent(shape) {
  if (shape.shape === "circle") {
    return [0, 90, 180, 270].map((bearing) => destination(shape.center, shape.radiusMeters, bearing));
  }
  return shape.points;
}

export function describeShape(shape) {
  if (shape.shape === "circle") return `Radius ${shape.radiusMeters.toLocaleString("en-IN")} m`;
  return `${shape.points.length} boundary points`;
}
