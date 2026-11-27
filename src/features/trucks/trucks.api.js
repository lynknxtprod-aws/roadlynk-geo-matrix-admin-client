import { api, ApiError } from "../../lib/api/http.js";

export const TRUCK_PAGE_SIZE = 20;

export async function getTrucks(companyId, { page = 1, limit = TRUCK_PAGE_SIZE } = {}) {
  const response = await api.get(
    `/api/companies/${encodeURIComponent(companyId)}/trucks`,
    { params: { page, limit } },
  );

  if (!Array.isArray(response?.data) || !response?.pagination) {
    throw new ApiError("The server returned an unexpected trucks response.");
  }

  return { trucks: response.data, pagination: response.pagination };
}

export async function createTruck(companyId, payload) {
  const response = await api.post(
    `/api/companies/${encodeURIComponent(companyId)}/trucks`,
    payload,
  );

  if (!response?.truck) {
    throw new ApiError("The server did not return the created truck.");
  }

  return response.truck;
}
