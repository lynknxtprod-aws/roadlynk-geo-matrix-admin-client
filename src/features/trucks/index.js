// Public API of the trucks feature.
// Other features import from "@/features/trucks", never from files inside it.
export { getTrucks, createTruck, TRUCK_PAGE_SIZE } from "./services/trucksService.js";
export {
  TRUCK_PROVIDERS,
  normalizeTruckNumber,
  truckProviderLabel,
} from "./trucks.domain.js";
