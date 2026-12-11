import { useScopedRecord } from "@/shared/lib/scope/scopeStore.js";
import { getClient } from "../services/clientsService.js";

/**
 * The client you are in. Comes from the scope store when this tab has already loaded it
 * (clients list, an earlier visit, before a refresh); otherwise fetched once.
 */
export function useClient(companyId, clientId) {
  return useScopedRecord("clients", clientId, companyId && clientId ? ["client", companyId, clientId] : null, () =>
    getClient(companyId, clientId),
  );
}
