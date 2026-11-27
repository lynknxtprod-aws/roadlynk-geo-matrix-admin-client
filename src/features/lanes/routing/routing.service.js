// Provider boundary for lane routing. Keep UI pages dependent on this module,
// not on a provider SDK or API response shape. Google Routes can replace the
// Valhalla implementation here in a later migration.
import { getTruckRouteAlternatives as getValhallaTruckRouteAlternatives } from "./valhalla.js";

export function getTruckRouteAlternatives(from, to, options) {
  return getValhallaTruckRouteAlternatives(from, to, options);
}
