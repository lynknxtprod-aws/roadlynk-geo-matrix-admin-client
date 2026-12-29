import { useCallback } from "react";
import { shallowEqual, useDispatch, useSelector } from "react-redux";
import { Link, Navigate, Outlet, useNavigate } from "react-router-dom";

import { setScope } from "@/app/store/scopeSlice.js";

/**
 * Every page address. None carries an id: the selected company, client, factory and so on
 * live in the Redux `scope` slice (persisted), so refreshing a page keeps its records.
 */
export const PATHS = {
  login: "/login",
  warRoom: "/war-room",

  companies: "/companies",
  companyNew: "/companies/new",
  companyEdit: "/company/edit",

  clients: "/clients",
  clientNew: "/clients/new",
  client: "/client",
  clientFactories: "/client/factories",
  clientDealers: "/client/dealers",
  clientLanes: "/client/lanes",

  factoryNew: "/client/factories/new",
  factory: "/client/factory",
  factoryEdit: "/client/factory/edit",
  factoryGeofence: "/client/factory/geofence",

  dealerNew: "/client/dealers/new",
  dealer: "/client/dealer",
  dealerEdit: "/client/dealer/edit",

  laneNew: "/client/lanes/new",
  lane: "/client/lane",
  laneEdit: "/client/lane/edit",

  trucks: "/trucks",
  truckNew: "/trucks/new",
  truckTrips: "/truck/trips",
  trip: "/trip",
  activeTrips: "/trips/active",

  drivers: "/drivers",
  driverNew: "/drivers/new",

  dcs: "/dc",
  dcNew: "/dc/new",
  dc: "/dc/view",
};

/** The selected ids: `{ companyId, clientId, factoryId, dealerId, laneId, truckId, tripId, dcId }`. */
export function useScope() {
  return useSelector((state) => state.scope, shallowEqual);
}

/** `go(path, scope?, options?)`: select ids (if given), then open the page. */
export function useGo() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  return useCallback(
    (path, scope, options) => {
      if (scope) dispatch(setScope(scope));
      navigate(path, options);
    },
    [dispatch, navigate],
  );
}

/** A Link that selects ids (`scope`) when followed. */
export function ScopedLink({ scope, onClick, ...props }) {
  const dispatch = useDispatch();
  return (
    <Link
      {...props}
      onClick={(event) => {
        if (scope) dispatch(setScope(scope));
        onClick?.(event);
      }}
    />
  );
}

// Where to go when a page's record is not selected (e.g. its parent changed since).
const FALLBACK = {
  companyId: PATHS.companies,
  clientId: PATHS.clients,
  factoryId: PATHS.clientFactories,
  dealerId: PATHS.clientDealers,
  laneId: PATHS.clientLanes,
  truckId: PATHS.trucks,
  tripId: PATHS.truckTrips,
  dcId: PATHS.dcs,
};

/** Layout route: renders its pages only when every id in `keys` is selected. */
export function RequireScope({ keys }) {
  const scope = useScope();
  const missing = keys.find((key) => !scope[key]);
  if (!missing) return <Outlet />;
  // A trip opened without its truck goes back to the trucks list.
  const target = missing === "tripId" && !scope.truckId ? PATHS.trucks : FALLBACK[missing];
  return <Navigate to={target} replace />;
}
