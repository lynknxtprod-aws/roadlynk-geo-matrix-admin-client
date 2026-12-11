import { api } from "@/shared/api/http.js";
import { remember } from "@/shared/lib/scope/scopeStore.js";

const factoryUrl = (companyId, clientId) =>
  `/api/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/factories`;

export async function getFactories(
  companyId,
  clientId,
  { page = 1, limit = 20 } = {},
) {
  const response = await api.get(factoryUrl(companyId, clientId), {
    params: { page, limit },
  });

  if (!Array.isArray(response?.data) || !response?.pagination) {
    throw new Error("The server returned an unexpected factories response.");
  }

  remember("factories", response.data);
  return {
    factories: response.data,
    pagination: response.pagination,
  };
}

export async function getFactory(companyId, clientId, factoryId) {
  const response = await api.get(
    `${factoryUrl(companyId, clientId)}/${encodeURIComponent(factoryId)}`,
  );

  remember("factories", response?.factory);
  return response?.factory;
}

export async function createFactory(companyId, clientId, payload) {
  const response = await api.post(factoryUrl(companyId, clientId), payload);

  remember("factories", response?.factory);
  return response?.factory;
}

export async function updateFactory(companyId, clientId, factoryId, payload) {
  const response = await api.patch(
    `${factoryUrl(companyId, clientId)}/${encodeURIComponent(factoryId)}`,
    payload,
  );

  remember("factories", response?.factory);
  return response?.factory;
}

export async function deleteFactory(companyId, clientId, factoryId) {
  return api.delete(
    `${factoryUrl(companyId, clientId)}/${encodeURIComponent(factoryId)}`,
  );
}

export async function setFactoryGeofences(companyId, clientId, factoryId, payload) {
  const response = await api.put(
    `${factoryUrl(companyId, clientId)}/${encodeURIComponent(factoryId)}/geofences`,
    payload,
  );

  remember("factories", response?.factory);
  return response?.factory;
}
