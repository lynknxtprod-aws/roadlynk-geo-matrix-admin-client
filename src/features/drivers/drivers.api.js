import { api, ApiError } from "../../lib/api/http.js";

export const DRIVER_PAGE_SIZE = 20;

export async function getDrivers(companyId, { page = 1, limit = DRIVER_PAGE_SIZE } = {}) {
  const response = await api.get(
    `/api/companies/${encodeURIComponent(companyId)}/drivers`,
    { params: { page, limit } },
  );

  if (!Array.isArray(response?.data) || !response?.pagination) {
    throw new ApiError("The server returned an unexpected drivers response.");
  }

  return { drivers: response.data, pagination: response.pagination };
}

export async function createDriver(companyId, payload) {
  const response = await api.post(
    `/api/companies/${encodeURIComponent(companyId)}/drivers`,
    payload,
  );

  if (!response?.driver) {
    throw new ApiError("The server did not return the created driver.");
  }

  return response.driver;
}
