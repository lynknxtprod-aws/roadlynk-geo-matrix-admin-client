export const ZONE_TYPES = {
  factory: {
    key: "factory",
    label: "Factory zones",
    singular: "Factory zone",
    stroke: "#0f766e",
    fill: "#14b8a6",
    min: 1,
    max: Infinity,
  },
  weighbridge: {
    key: "weighbridge",
    label: "Weighbridge",
    singular: "Weighbridge zone",
    stroke: "#a21caf",
    fill: "#e879f9",
    min: 1,
    // Drawing a new weighbridge replaces the existing one (see useGeofenceEditor).
    max: 1,
  },
};

export const ZONE_TYPE_KEYS = Object.keys(ZONE_TYPES);

/** Checklist shown in the side panel; Save is allowed only when all pass. */
export function geofenceRules(counts) {
  return [
    {
      key: "factory",
      label: "At least one factory zone",
      ok: counts.factory >= ZONE_TYPES.factory.min,
    },
    {
      key: "weighbridge",
      label: "One weighbridge zone",
      ok: counts.weighbridge === ZONE_TYPES.weighbridge.max,
    },
  ];
}

export function countZones(zones) {
  return ZONE_TYPE_KEYS.reduce(
    (counts, key) => ({ ...counts, [key]: zones.filter((zone) => zone.zoneType === key).length }),
    {},
  );
}
