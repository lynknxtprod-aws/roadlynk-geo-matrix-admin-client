import { api, ApiError } from "@/shared/api/http.js";
import { remember } from "@/shared/lib/scope/scopeStore.js";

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

  remember("companies", response.data);
  return {
    companies: response.data,
    pagination: response.pagination,
  };
}

export async function getCompanies(config) {
  const response = await api.get("/api/companies", config);
  const companies = response?.data ?? response?.companies ?? response;
  if (!Array.isArray(companies)) return [];
  remember("companies", companies);
  return companies;
}

export async function createCompany(payload, config) {
  const response = await api.post("/api/companies", payload, config);
  const company = response?.company ?? response?.data ?? response;
  remember("companies", company);
  return company;
}

export async function updateCompany(companyId, payload, config) {
  const response = await api.patch(
    `/api/companies/${encodeURIComponent(companyId)}`,
    payload,
    config,
  );
  const company = response?.company ?? response?.data ?? response;
  remember("companies", company);
  return company;
}
