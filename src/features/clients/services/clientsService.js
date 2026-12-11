import { api, ApiError } from "@/shared/api/http.js";
import { remember } from "@/shared/lib/scope/scopeStore.js";

export async function getClients(companyId, { page = 1, limit = 20 } = {}) {
  const response = await api.get(
    `/api/companies/${encodeURIComponent(companyId)}/clients`,
    {
      params: { page, limit },
    },
  );

  // The backend contract is:
  // { success: true, data: [...], pagination: {...} }
  if (!Array.isArray(response?.data) || !response?.pagination) {
    throw new ApiError("The server returned an unexpected clients response.");
  }

  remember("clients", response.data);
  return {
    clients: response.data,
    pagination: response.pagination,
  };
}

export async function createClient(companyId, payload) {
  const response = await api.post(
    `/api/companies/${encodeURIComponent(companyId)}/clients`,
    payload,
  );

  // Controller returns: { client: savedClient }
  if (!response?.client) {
    throw new ApiError("The server did not return the created client.");
  }
  remember("clients", response.client);

  return response.client;
}


export async function getClient(companyId, clientId) {
  const response = await api.get(
    `/api/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}`,
  );

  if (!response?.client) {
    throw new ApiError("The server did not return client details.");
  }
  remember("clients", response.client);

  return response.client;
}
