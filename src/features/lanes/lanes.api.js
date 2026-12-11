import { api, ApiError } from "@/shared/api/http.js";
import { remember } from "@/shared/lib/scope/scopeStore.js";

const lanesUrl = (companyId) =>
  `/api/companies/${encodeURIComponent(companyId)}/lanes`;

export async function getLanes(companyId, { clientId, page = 1, limit = 20 } = {}) {
  const response = await api.get(lanesUrl(companyId), {
    params: { ...(clientId ? { clientId } : {}), page, limit },
  });
  if (!Array.isArray(response?.data) || !response?.pagination) {
    throw new ApiError("The server returned an unexpected lanes response.");
  }
  remember("lanes", response.data);
  return { lanes: response.data, pagination: response.pagination };
}

export async function getLane(companyId, laneId) {
  const response = await api.get(`${lanesUrl(companyId)}/${encodeURIComponent(laneId)}`);
  if (!response?.lane) throw new ApiError("The server did not return lane details.");
  remember("lanes", response.lane);
  return response.lane;
}

export async function createLane(companyId, payload) {
  const response = await api.post(lanesUrl(companyId), payload);
  if (!response?.lane) throw new ApiError("The server did not return the created lane.");
  return response.lane;
}

export async function updateLane(companyId, laneId, payload) {
  const response = await api.patch(`${lanesUrl(companyId)}/${encodeURIComponent(laneId)}`, payload);
  if (!response?.lane) throw new ApiError("The server did not return the updated lane.");
  return response.lane;
}

export async function deleteLane(companyId, laneId) {
  return api.delete(`${lanesUrl(companyId)}/${encodeURIComponent(laneId)}`);
}

/**
 * Road routes between two points, calculated by the backend (Google Routes API).
 * Returns up to three alternatives: [{ distanceMeters, durationSeconds, via, option, optionsCount, points }].
 */
export async function calculateLaneRoutes(companyId, origin, destination, { signal } = {}) {
  const response = await api.post(
    `${lanesUrl(companyId)}/routes/calculate`,
    {
      origin: { lat: Number(origin.lat), lng: Number(origin.lng) },
      destination: { lat: Number(destination.lat), lng: Number(destination.lng) },
    },
    { signal },
  );
  const routes = Array.isArray(response?.routes) ? response.routes : [];
  if (!routes.length) throw new ApiError("No road route was found between these locations.");
  return routes;
}
