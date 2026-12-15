import { fromGeoJsonCoordinates, toLatLng } from "@/shared/lib/maps/mapGeometry.js";

/**
 * A trip's unloading records, oldest first, with `position` as { lat, lng } or null.
 * The trips API and the WebSocket send the location either as { lat, lng } or as a
 * GeoJSON point ({ type: "Point", coordinates: [lng, lat] }); both are accepted.
 */
export function readUnloadingRecords(trip) {
  const records = Array.isArray(trip?.unloadingRecords) ? trip.unloadingRecords : [];
  return records
    .map((record, index) => ({
      key: record.submissionId || `${record.at}-${index}`,
      submissionId: record.submissionId || null,
      bagsUnloaded: Number(record.bagsUnloaded) || 0,
      imageUrl: record.imageUrl || null,
      at: record.at || null,
      position:
        toLatLng(record.location) ?? fromGeoJsonCoordinates(record.location?.coordinates),
    }))
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}
