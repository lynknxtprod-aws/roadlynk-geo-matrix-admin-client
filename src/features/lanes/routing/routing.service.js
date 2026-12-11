// Lane routing goes through the backend (POST /lanes/routes/calculate), which calls the
// Google Routes API with the server's key. Pages use this module, not the API directly.
import { calculateLaneRoutes } from "../lanes.api.js";

export function getTruckRouteAlternatives(companyId, from, to, options) {
  return calculateLaneRoutes(companyId, from, to, options);
}
