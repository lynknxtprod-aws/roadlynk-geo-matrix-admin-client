import { api, ApiError } from "../../lib/api/http.js";

export const COMPANY_PAGE_SIZE = 20;

export async function getCompaniesPage({
  page = 1,
  limit = COMPANY_PAGE_SIZE,
} = {}) {
  const response = await api.get("/api/companies", {
    params: { page, limit },
  });

  if (!Array.isArray(response?.data) || !response?.pagination) {
    throw new ApiError("The server returned an unexpected companies response.");
  }

  return {
    companies: response.data,
    pagination: response.pagination,
  };
}

export async function getCompanies(config) {
  const response = await api.get("/api/companies", config);
  const companies = response?.data ?? response?.companies ?? response;
  return Array.isArray(companies) ? companies : [];
}

export async function createCompany(payload, config) {
  const response = await api.post("/api/companies", payload, config);
  return response?.company ?? response?.data ?? response;
}

export async function updateCompany(companyId, payload, config) {
  const response = await api.patch(
    `/api/companies/${encodeURIComponent(companyId)}`,
    payload,
    config,
  );
  return response?.company ?? response?.data ?? response;
}
