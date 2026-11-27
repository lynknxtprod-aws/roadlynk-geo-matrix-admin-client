import { api } from "../../lib/api/http.js";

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

  return {
    factories: response.data,
    pagination: response.pagination,
  };
}

export async function getFactory(companyId, clientId, factoryId) {
  const response = await api.get(
    `${factoryUrl(companyId, clientId)}/${encodeURIComponent(factoryId)}`,
  );

  return response?.factory;
}

export async function createFactory(companyId, clientId, payload) {
  const response = await api.post(factoryUrl(companyId, clientId), payload);

  return response?.factory;
}

export async function updateFactory(companyId, clientId, factoryId, payload) {
  const response = await api.patch(
    `${factoryUrl(companyId, clientId)}/${encodeURIComponent(factoryId)}`,
    payload,
  );

  return response?.factory;
}

export async function deleteFactory(companyId, clientId, factoryId) {
  return api.delete(
    `${factoryUrl(companyId, clientId)}/${encodeURIComponent(factoryId)}`,
  );
}

export async function setFactoryZone(companyId, clientId, factoryId, payload) {
  const response = await api.put(
    `${factoryUrl(companyId, clientId)}/${encodeURIComponent(factoryId)}/zone`,
    payload,
  );

  return response?.factory;
}

export async function removeFactoryZone(companyId, clientId, factoryId) {
  const response = await api.delete(
    `${factoryUrl(companyId, clientId)}/${encodeURIComponent(factoryId)}/zone`,
  );

  return response?.factory;
}
