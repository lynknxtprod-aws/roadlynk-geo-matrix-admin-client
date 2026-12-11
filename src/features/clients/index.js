// Public API of the clients feature.
// Other features import from "@/features/clients", never from files inside it.
export { getClient, getClients } from "./services/clientsService.js";
export { useClient } from "./hooks/useClientDetails.js";
