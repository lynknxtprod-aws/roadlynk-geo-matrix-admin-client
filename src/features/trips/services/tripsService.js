import { api, ApiError } from "@/shared/api/http.js";
import { API_BASE_URL } from "@/config/env.js";

export const TRIP_HISTORY_PAGE_SIZE = 20;
export const TRIP_GPS_PAGE_SIZE = 500;

const companyUrl = (companyId) =>
  `/api/companies/${encodeURIComponent(companyId)}`;

export async function getTruckTripHistory(
  companyId,
  truckId,
  { page = 1, limit = TRIP_HISTORY_PAGE_SIZE, signal } = {},
) {
  const response = await api.get(
    `${companyUrl(companyId)}/trucks/${encodeURIComponent(truckId)}/trips`,
    { params: { page, limit }, signal },
  );
  if (!Array.isArray(response?.trips) || !response?.pagination) {
    throw new ApiError(
      "The server returned an unexpected trip history response.",
    );
  }
  return response;
}

/** GET /companies/:companyId/trips/active: the company's active trips, newest first (limit up to 100). */
export async function getActiveCompanyTrips(
  companyId,
  { page = 1, limit = TRIP_HISTORY_PAGE_SIZE, signal } = {},
) {
  const response = await api.get(`${companyUrl(companyId)}/trips/active`, {
    params: { page, limit },
    signal,
  });
  if (!Array.isArray(response?.trips) || !response?.pagination) {
    throw new ApiError(
      "The server returned an unexpected active trips response.",
    );
  }
  return response;
}

export async function getTripDetails(
  companyId,
  tripId,
  { gpsCursor, gpsLimit = TRIP_GPS_PAGE_SIZE, signal } = {},
) {
  const response = await api.get(
    `${companyUrl(companyId)}/trips/${encodeURIComponent(tripId)}`,
    {
      params: {
        gpsLimit,
        ...(gpsCursor ? { gpsCursor } : {}),
      },
      signal,
    },
  );
  if (!response?.trip || !Array.isArray(response?.gps?.points)) {
    throw new ApiError(
      "The server returned an unexpected trip details response.",
    );
  }
  return response;
}

export async function getCompanyTruckLocations(companyId, { signal } = {}) {
  const response = await api.get(`${companyUrl(companyId)}/trucks/locations`, {
    signal,
  });
  if (!Array.isArray(response?.locations)) {
    throw new ApiError(
      "The server returned an unexpected truck locations response.",
    );
  }
  return response.locations;
}

export async function getTruckById(companyId, truckId, { signal } = {}) {
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages) {
    const response = await api.get(`${companyUrl(companyId)}/trucks`, {
      params: { page, limit: 20 },
      signal,
    });
    const trucks = response?.data;
    if (!Array.isArray(trucks) || !response?.pagination) {
      throw new ApiError("The server returned an unexpected trucks response.");
    }
    const match = trucks.find((truck) => String(truck._id) === String(truckId));
    if (match) return match;
    totalPages = Number(response.pagination.totalPages) || 0;
    page += 1;
  }
  return null;
}

/**
 * The truck's current active trip, or null when it has none (the server answers 404).
 * The endpoint returns the trip document itself, not a `{ trip }` wrapper.
 */
export async function getActiveTripByTruckNumber(truckNumber) {
  let trip;
  try {
    trip = await api.get(
      `/api/trucks/${encodeURIComponent(truckNumber)}/active-trip`,
    );
  } catch (error) {
    if (error instanceof ApiError && error.details?.error?.code === "RDL48010") {
      return null;
    }
    throw error;
  }
  if (!trip?._id || !trip?.factory?._id) {
    throw new ApiError("The server returned an unexpected active trip response.");
  }
  return trip;
}

/**
 * Records an unloading for the trip, through the same endpoint the driver app uses,
 * so the entry reaches the trip, the WebSocket and the driver app alike.
 * The server answers 202: the record is applied shortly after, asynchronously.
 */
export async function submitUnloading(tripId, { bagsUnloaded, imageUrl, location }) {
  return api.post(`/api/driver-trip/${encodeURIComponent(tripId)}/bag-count`, {
    bagsUnloaded,
    imageUrl,
    location,
  });
}

const isPhotoUrl = (value) => /^(https?:\/\/|\/)\S+$/.test(value);

/**
 * The first photo link in an upload response (same rule as the driver app): looks through
 * the whole body, preferring fields named like a link, so `{ urls: [...] }`,
 * `{ data: [{ url }] }` and similar shapes all work. A path ("/uploads/a.jpg") is made
 * absolute with the API origin. Null when there is no link.
 */
export function findPhotoUrl(body, origin) {
  const queue = [body];
  while (queue.length) {
    const value = queue.shift();
    if (typeof value === "string") {
      if (isPhotoUrl(value)) return value.startsWith("/") ? `${origin}${value}` : value;
    } else if (Array.isArray(value)) {
      queue.push(...value);
    } else if (value !== null && typeof value === "object") {
      const entries = Object.entries(value);
      entries.sort(([a], [b]) => Number(/url|link|location/i.test(b)) - Number(/url|link|location/i.test(a)));
      queue.push(...entries.map(([, item]) => item));
    }
  }
  return null;
}

/**
 * Uploads an unloading photo the way the driver app does: POST /api/uploads/photos,
 * multipart, field `photos`. Returns the photo's URL, to send as `imageUrl`.
 */
export async function uploadUnloadingPhoto(file) {
  const form = new FormData();
  form.append("photos", file, file.name || `unloading-${Date.now()}.jpg`);
  const body = await api.post("/api/uploads/photos", form, { timeout: 60_000 });
  const url = findPhotoUrl(body, API_BASE_URL || window.location.origin);
  if (!url) throw new Error("The photo uploaded, but the server did not return its link.");
  return url;
}

/**
 * Saves the reason for one route deviation of a trip, through the driver-trip endpoint
 * (it accepts admin tokens). Returns { tripId, deviationId, reason, reasonUpdatedAt,
 * reasonUpdatedByRole, reasonUpdatedById }.
 */
export async function updateRouteDeviationReason(tripId, deviationId, reason) {
  const response = await api.patch(
    `/api/driver-trip/${encodeURIComponent(tripId)}/route-deviations/${encodeURIComponent(deviationId)}/reason`,
    { reason },
  );
  return response?.data ?? response;
}

/**
 * PATCH /companies/:companyId/trips/:tripId/return-factory with { factoryId }: sets the factory
 * the truck returns to. The server works out the driving distance from the truck's last GPS
 * point and returns { tripId, returnTrip: { _id, clientId, factoryName, location, distanceMeters } }.
 */
export async function updateReturnFactory(companyId, tripId, factoryId) {
  return api.patch(
    `${companyUrl(companyId)}/trips/${encodeURIComponent(tripId)}/return-factory`,
    { factoryId },
  );
}
