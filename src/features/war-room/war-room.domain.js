function first(...values) {
  return values.find(
    (value) => value !== undefined && value !== null && value !== "",
  );
}

function numberValue(...values) {
  const value = Number(first(...values));
  return Number.isFinite(value) ? value : null;
}

function coordinates(location) {
  const geoJson = location?.coordinates;
  if (Array.isArray(geoJson) && geoJson.length >= 2) {
    const lat = numberValue(geoJson[1]);
    const lng = numberValue(geoJson[0]);
    if (lat !== null && lng !== null) return { lat, lng };
  }

  const lat = numberValue(location?.lat, location?.latitude);
  const lng = numberValue(location?.lng, location?.lon, location?.longitude);
  return lat === null || lng === null ? null : { lat, lng };
}

function distanceKm(...sources) {
  for (const source of sources) {
    const km = numberValue(
      source?.distanceTravelledKm,
      source?.tripDistanceKm,
      source?.tripDistance,
      source?.tripKm,
      source?.distanceKm,
      source?.totalDistanceKm,
    );
    if (km !== null) return km;

    const meters = numberValue(
      source?.distanceTravelledMeters,
      source?.tripDistanceMeters,
      source?.totalDistanceMeters,
    );
    if (meters !== null) return meters / 1000;
  }
  return null;
}

/**
 * Km left back to the factory: the server's `backToFactoryDistanceMeters`, set when
 * unloading completes (driving distance from the last unloading point to the factory)
 * and counted down as the truck drives. Null until the server has calculated it.
 */
function backToFactoryKm(...sources) {
  const meters = numberValue(...sources.map((source) => source?.backToFactoryDistanceMeters));
  return meters === null ? null : meters / 1000;
}

const hasBackToFactory = (source) =>
  Boolean(source) && Object.hasOwn(source, "backToFactoryDistanceMeters");

function getTruckNumber(row) {
  return String(
    first(
      row?.truck?.truckNumber,
      row?.truck?.registrationNumber,
      row?.truck?.vehicleNumber,
      row?.truckNumber,
      row?.registrationNumber,
      row?.truck?.number,
      row?.activeTrip?.truck?.truckNumber,
      row?.activeTrip?.truck?.truckId,
      row?.trip?.truck?.truckNumber,
      row?.trip?.truck?.truckId,
      "Unknown truck",
    ),
  );
}

function compareNumbers(a, b) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

function compareTruckNumbers(a, b) {
  return a.truckNumber.localeCompare(b.truckNumber);
}

export function normalizeWarRoomTruck(row, index) {
  const trip = row?.activeTrip || row?.trip || null;
  const location =
    coordinates(row?.location) ||
    coordinates(row?.latestLocation) ||
    coordinates(row?.lastLocation) ||
    coordinates(trip?.lastLocation);
  const truck = row?.truck || trip?.truck;
  const companyId = String(
    first(row?.truck?.companyId, row?.companyId, trip?.companyId, ""),
  );
  const truckNumber = getTruckNumber(row);
  const tripStatus = trip?.status ?? null;
  const approvedFrom = trip?.approvedRoute?.from;
  const approvedTo = trip?.approvedRoute?.to;

  return {
    id: String(
      first(
        row?.truck?._id,
        row?.truck?.id,
        trip?.truck?._id,
        trip?.truck?.id,
        row?.truckRef,
        row?._id,
        row?.id,
        row?.truckId,
        `${companyId || "company"}-${truckNumber}-${index}`,
      ),
    ),
    truckNumber,
    company: String(
      first(
        row?.truck?.companyName,
        row?.companyName,
        trip?.companyName,
        row?.truck?.companyId,
        row?.companyId,
        "—",
      ),
    ),
    companyId,
    truckIds: [
      row?.truck?._id,
      row?.truck?.id,
      trip?.truck?._id,
      trip?.truck?.id,
      row?.truckRef,
      row?._id,
      row?.id,
      row?.truckId,
    ]
      .filter(Boolean)
      .map(String),
    tripId: first(trip?.activeTripId, trip?._id, trip?.tripId, null),
    tripStatus,
    isActiveTrip: tripStatus === "active",
    dcAttached: Boolean(
      first(trip?.dcId, row?.dcId, trip?.dcNumber, row?.dcNumber),
    ),
    dcNumber: first(trip?.dcNumber, row?.dcNumber, null),
    clientId: first(trip?.clientId, row?.clientId, null),
    driverName: first(
      trip?.driver?.driverName,
      row?.driverName,
      null,
    ),
    driverMobile: first(
      trip?.driver?.mobileNumber,
      row?.driver?.mobileNumber,
      row?.driverMobile,
      null,
    ),
    dealerName: first(
      approvedTo?.name,
      trip?.destination?.name,
      row?.dealerName,
      null,
    ),
    dealerId: first(
      approvedTo?.dealerId,
      trip?.destination?.dealerId,
      trip?.dealerId,
      row?.dealerId,
      null,
    ),
    dealerCode: first(
      approvedTo?.dealerCode,
      approvedTo?.code,
      trip?.destination?.dealerCode,
      trip?.dealerCode,
      row?.dealerCode,
      null,
    ),
    latitude: location?.lat ?? null,
    longitude: location?.lng ?? null,
    speed: numberValue(
      row?.location?.speedKmph,
      row?.location?.speed,
      row?.location?.speedKph,
      row?.latestLocation?.speedKmph,
      row?.latestLocation?.speed,
      row?.latestLocation?.speedKph,
      row?.lastLocation?.speedKmph,
      row?.lastLocation?.speed,
      row?.lastLocation?.speedKph,
    ),
    locationTime: first(
      row?.location?.recordedAt,
      row?.location?.timestamp,
      row?.location?.receivedAt,
      row?.location?.time,
      row?.latestLocation?.recordedAt,
      row?.latestLocation?.timestamp,
      row?.latestLocation?.receivedAt,
      row?.latestLocation?.time,
      row?.lastLocation?.recordedAt,
      row?.lastLocation?.timestamp,
      row?.lastLocation?.receivedAt,
      row?.lastLocation?.time,
      trip?.lastRecordedAt,
      row?.lastRecordedAt,
    ),
    tripDistanceKm: distanceKm(trip, row),
    permittedDistanceKm: numberValue(
      trip?.permittedKm,
      trip?.permittedDistanceKm,
      trip?.permittedDistance,
      trip?.allowedDistanceKm,
      row?.permittedKm,
      row?.permittedDistanceKm,
    ),
    backToFactoryKm: backToFactoryKm(trip, row),
    unloadingCompleted:
      typeof trip?.unloadingCompleted === "boolean"
        ? trip.unloadingCompleted
        : null,
    factoryName: first(
      approvedFrom?.name,
      trip?.factory?.factoryName,
      trip?.factory?.name,
      "Factory",
    ),
    raw: row,
    truck,
  };
}

export function matchesWarRoomTruck(row, message) {
  const messageTruckNumber = String(
    first(
      message?.truckNumber,
      message?.truck?.truckNumber,
      message?.activeTrip?.truck?.truckNumber,
      message?.activeTrip?.truck?.truckId,
      message?.trip?.truck?.truckNumber,
      message?.trip?.truck?.truckId,
      message?.truckId,
      "",
    ),
  );
  const messageTruckId = String(
    first(
      message?.truckRef,
      message?.truck?._id,
      message?.truck?.id,
      message?.activeTrip?.truck?._id,
      message?.trip?.truck?._id,
      message?.truckId,
      "",
    ),
  );
  const companyId = String(
    first(
      message?.companyId,
      message?.truck?.companyId,
      message?.activeTrip?.companyId,
      message?.trip?.companyId,
      "",
    ),
  );
  const matchesIdentity =
    (messageTruckNumber && row.truckNumber === messageTruckNumber) ||
    (messageTruckId && row.truckIds.includes(messageTruckId));

  return (
    matchesIdentity &&
    (!companyId || !row.companyId || row.companyId === companyId)
  );
}

function eventTrip(message) {
  if (Object.hasOwn(message || {}, "activeTrip")) {
    return { included: true, trip: message.activeTrip };
  }
  if (Object.hasOwn(message || {}, "trip")) {
    return { included: true, trip: message.trip };
  }
  return { included: false, trip: null };
}

export function mergeWarRoomTruckEvent(row, message) {
  const tripUpdate = eventTrip(message);
  const activeTrip = tripUpdate.trip || message?.activeTrip || message?.trip;
  const tripCleared = tripUpdate.included && !tripUpdate.trip;
  const location =
    coordinates(message?.location) ||
    coordinates(message?.latestLocation) ||
    coordinates(message?.lastLocation) ||
    coordinates(activeTrip?.lastLocation);
  const tripStatus = tripCleared
    ? null
    : first(activeTrip?.status, message?.tripStatus, row.tripStatus);
  const approvedFrom = activeTrip?.approvedRoute?.from;
  const approvedTo = activeTrip?.approvedRoute?.to;
  const nestedHasDc =
    activeTrip &&
    (Object.hasOwn(activeTrip, "dcId") ||
      Object.hasOwn(activeTrip, "dcNumber"));
  const outerHasDc =
    Object.hasOwn(message || {}, "dcId") ||
    Object.hasOwn(message || {}, "dcNumber");
  const dcAttached = tripCleared
    ? false
    : nestedHasDc || outerHasDc
      ? Boolean(
          activeTrip?.dcId ||
            activeTrip?.dcNumber ||
            message?.dcId ||
            message?.dcNumber,
        )
      : row.dcAttached;
  const unloadingCompleted = tripCleared
    ? null
    : typeof activeTrip?.unloadingCompleted === "boolean"
      ? activeTrip.unloadingCompleted
      : typeof message?.unloadingCompleted === "boolean"
        ? message.unloadingCompleted
        : row.unloadingCompleted;
  const distance = tripCleared
    ? null
    : distanceKm(message, activeTrip);
  const permittedDistance = tripCleared
    ? null
    : numberValue(
        message?.permittedKm,
        message?.permittedDistanceKm,
        message?.permittedDistance,
        message?.allowedDistanceKm,
        activeTrip?.permittedKm,
        activeTrip?.permittedDistanceKm,
        activeTrip?.permittedDistance,
        activeTrip?.allowedDistanceKm,
      );

  return {
    ...row,
    truckNumber: String(
      first(
        message?.truckNumber,
        message?.truck?.truckNumber,
        activeTrip?.truck?.truckNumber,
        activeTrip?.truck?.truckId,
        row.truckNumber,
      ),
    ),
    company: String(
      first(
        message?.companyName,
        activeTrip?.companyName,
        row.company,
      ),
    ),
    latitude: location?.lat ?? row.latitude,
    longitude: location?.lng ?? row.longitude,
    speed:
      numberValue(
        message?.speedKmph,
        message?.speed,
        message?.speedKph,
        message?.location?.speedKmph,
        message?.location?.speed,
        message?.location?.speedKph,
      ) ?? row.speed,
    locationTime: first(
      message?.recordedAt,
      message?.timestamp,
      message?.receivedAt,
      message?.time,
      message?.location?.recordedAt,
      message?.location?.timestamp,
      message?.location?.receivedAt,
      message?.location?.time,
      activeTrip?.lastRecordedAt,
      message?.at,
      row.locationTime,
    ),
    tripId: tripCleared
      ? null
      : first(
          message?.activeTripId,
          message?.tripId,
          activeTrip?.activeTripId,
          activeTrip?._id,
          activeTrip?.tripId,
          row.tripId,
        ),
    tripStatus,
    companyId: String(
      first(message?.companyId, activeTrip?.companyId, row.companyId, ""),
    ),
    clientId: tripCleared
      ? null
      : first(activeTrip?.clientId, message?.clientId, row.clientId, null),
    driverName: tripCleared
      ? null
      : first(
          activeTrip?.driver?.driverName,
          message?.driverName,
          row.driverName,
          null,
        ),
    driverMobile: tripCleared
      ? null
      : first(
          activeTrip?.driver?.mobileNumber,
          message?.driverMobile,
          row.driverMobile,
          null,
        ),
    dealerName: tripCleared
      ? null
      : first(
          approvedTo?.name,
          activeTrip?.destination?.name,
          message?.dealerName,
          row.dealerName,
          null,
        ),
    dealerId: tripCleared
      ? null
      : first(
          approvedTo?.dealerId,
          activeTrip?.destination?.dealerId,
          activeTrip?.dealerId,
          message?.dealerId,
          row.dealerId,
          null,
        ),
    dealerCode: tripCleared
      ? null
      : first(
          approvedTo?.dealerCode,
          approvedTo?.code,
          activeTrip?.destination?.dealerCode,
          activeTrip?.dealerCode,
          message?.dealerCode,
          row.dealerCode,
          null,
        ),
    isActiveTrip: tripCleared
      ? false
      : tripStatus
        ? tripStatus === "active"
        : row.isActiveTrip,
    dcAttached,
    dcNumber: tripCleared
      ? null
      : first(
          activeTrip?.dcNumber,
          message?.dcNumber,
          row.dcNumber,
          null,
        ),
    tripDistanceKm: distance ?? (tripCleared ? null : row.tripDistanceKm),
    permittedDistanceKm:
      permittedDistance ?? (tripCleared ? null : row.permittedDistanceKm),
    // A message that carries the key (even as null) replaces the value; others keep it.
    backToFactoryKm: tripCleared
      ? null
      : hasBackToFactory(message) || hasBackToFactory(activeTrip)
        ? backToFactoryKm(message, activeTrip)
        : (row.backToFactoryKm ?? null),
    unloadingCompleted,
    factoryName: tripCleared
      ? "Factory"
      : first(
          approvedFrom?.name,
          activeTrip?.factory?.factoryName,
          activeTrip?.factory?.name,
          row.factoryName,
        ),
  };
}

function isEligible(truck) {
  return truck.isActiveTrip && truck.dcAttached;
}

export function splitWarRoomTrucks(trucks) {
  const toDealer = [];
  const toFactory = [];

  for (const truck of trucks) {
    if (!isEligible(truck)) continue;

    if (truck.unloadingCompleted === false) {
      const remainingKm =
        truck.permittedDistanceKm === null || truck.tripDistanceKm === null
          ? null
          : truck.permittedDistanceKm - truck.tripDistanceKm;
      toDealer.push({ ...truck, remainingKm });
    } else if (truck.unloadingCompleted === true) {
      // Km left to the factory, straight from the server (backToFactoryDistanceMeters).
      toFactory.push({ ...truck, factoryScoreKm: truck.backToFactoryKm });
    }
  }

  toDealer.sort(
    (a, b) =>
      compareNumbers(a.remainingKm, b.remainingKm) ||
      compareTruckNumbers(a, b),
  );
  toFactory.sort(
    (a, b) =>
      compareNumbers(a.factoryScoreKm, b.factoryScoreKm) ||
      compareTruckNumbers(a, b),
  );

  return { toDealer, toFactory };
}

export function formatWarRoomNumber(value, digits = 2) {
  return Number.isFinite(value)
    ? value.toLocaleString(undefined, { maximumFractionDigits: digits })
    : "—";
}

export function formatWarRoomTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}
