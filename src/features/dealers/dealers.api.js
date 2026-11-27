import { api, ApiError } from "../../lib/api/http.js";

const dealersUrl = (companyId, clientId) =>
  `/api/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/dealers`;

export async function getDealers(companyId, clientId, { page = 1, limit = 20 } = {}) {
  const response = await api.get(dealersUrl(companyId, clientId), { params: { page, limit } });
  if (!Array.isArray(response?.data) || !response?.pagination) {
    throw new ApiError("The server returned an unexpected dealers response.");
  }
  return { dealers: response.data, pagination: response.pagination };
}

export async function getDealer(companyId, clientId, dealerId) {
  const response = await api.get(`${dealersUrl(companyId, clientId)}/${encodeURIComponent(dealerId)}`);
  if (!response?.dealer) throw new ApiError("The server did not return dealer details.");
  return response.dealer;
}

export async function createDealer(companyId, clientId, payload) {
  const response = await api.post(dealersUrl(companyId, clientId), payload);
  if (!response?.dealer) throw new ApiError("The server did not return the created dealer.");
  return response.dealer;
}

export async function updateDealer(companyId, clientId, dealerId, payload) {
  const response = await api.patch(`${dealersUrl(companyId, clientId)}/${encodeURIComponent(dealerId)}`, payload);
  if (!response?.dealer) throw new ApiError("The server did not return the updated dealer.");
  return response.dealer;
}

export async function deleteDealer(companyId, clientId, dealerId) {
  return api.delete(`${dealersUrl(companyId, clientId)}/${encodeURIComponent(dealerId)}`);
}
