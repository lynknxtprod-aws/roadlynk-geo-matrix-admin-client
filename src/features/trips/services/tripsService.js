import { api, ApiError } from "@/shared/api/http.js";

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
