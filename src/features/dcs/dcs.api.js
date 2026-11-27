import { api, ApiError } from "../../lib/api/http.js";
export const DC_PAGE_SIZE = 20;
const baseUrl = (companyId) => `/api/companies/${encodeURIComponent(companyId)}/dcs`;
export async function getDcs(companyId, { page = 1, limit = DC_PAGE_SIZE, clientId } = {}) {
  const response = await api.get(baseUrl(companyId), { params: { page, limit, ...(clientId ? { clientId } : {}) } });
  if (!Array.isArray(response?.data) || !response?.pagination) throw new ApiError("The server returned an unexpected delivery challans response.");
  return { dcs: response.data, pagination: response.pagination };
}
export async function getDc(companyId, dcId) {
  const response = await api.get(`${baseUrl(companyId)}/${encodeURIComponent(dcId)}`);
  if (!response?.dc) throw new ApiError("The server did not return delivery challan details.");
  return response.dc;
}
export async function createDc(companyId, payload) {
  const response = await api.post(baseUrl(companyId), payload);
  if (!response?.dc) throw new ApiError("The server did not return the created delivery challan.");
  return response.dc;
}
export async function updateDc(companyId, dcId, payload) {
  const response = await api.patch(`${baseUrl(companyId)}/${encodeURIComponent(dcId)}`, payload);
  if (!response?.dc) throw new ApiError("The server did not return the updated delivery challan.");
  return response.dc;
}
export async function voidDc(companyId, dcId, voidReason) {
  const response = await api.patch(`${baseUrl(companyId)}/${encodeURIComponent(dcId)}/void`, { voidReason });
  if (!response?.dc) throw new ApiError("The server did not return the voided delivery challan.");
  return response.dc;
}
