import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { LoaderCircle } from "lucide-react";

import { AppShell } from "@/app/layout/AppShell.jsx";
import { PATHS as P, RequireScope } from "@/app/navigation.jsx";
import { ProtectedRoute } from "./ProtectedRoute.jsx";
import { PublicRoute } from "./PublicRoute.jsx";
import { RouteErrorBoundary } from "./RouteErrorBoundary.jsx";

const RELOADED_KEY = "route-chunk-reloaded";

// Each page is loaded only when its route is first visited.
// Pages use named exports, so pick the export by name.
// If a page's file can't be fetched (a new deploy or a dev-server restart replaced it), reload
// the app once to pick up the current files; a second failure is shown by RouteErrorBoundary.
const page = (load, name) =>
  lazy(() =>
    load().then(
      (module) => {
        sessionStorage.removeItem(RELOADED_KEY);
        return { default: module[name] };
      },
      (error) => {
        if (!sessionStorage.getItem(RELOADED_KEY)) {
          sessionStorage.setItem(RELOADED_KEY, "1");
          window.location.reload();
          return new Promise(() => {});
        }
        throw error;
      },
    ),
  );

const LoginPage = page(() => import("@/features/auth/LoginPage.jsx"), "LoginPage");
const WarRoomPage = page(() => import("@/features/war-room/WarRoomPage.jsx"), "WarRoomPage");

const CompaniesPage = page(() => import("@/features/companies/pages/CompaniesPage/CompaniesPage.jsx"), "CompaniesPage");
const CompanyFormPage = page(() => import("@/features/companies/pages/CompanyFormPage/CompanyFormPage.jsx"), "CompanyFormPage");

const ClientsPage = page(() => import("@/features/clients/pages/ClientsPage/ClientsPage.jsx"), "ClientsPage");
const ClientFormPage = page(() => import("@/features/clients/pages/ClientFormPage/ClientFormPage.jsx"), "ClientFormPage");

const ClientDetailLayout = page(() => import("@/features/clients/pages/ClientDetailPage/ClientDetailLayout.jsx"), "ClientDetailLayout");
const FactoriesTab = page(() => import("@/features/factories/pages/FactoriesTab/FactoriesTab.jsx"), "FactoriesTab");
const FactoryFormPage = page(() => import("@/features/factories/FactoryFormPage.jsx"), "FactoryFormPage");
const FactoryOverviewPage = page(() => import("@/features/factories/FactoryOverviewPage.jsx"), "FactoryOverviewPage");
const GeofenceMapEditorPage = page(() => import("@/features/factories/GeofenceMapEditorPage.jsx"), "GeofenceMapEditorPage");

const DealersTab = page(() => import("@/features/dealers/pages/DealersTab/DealersTab.jsx"), "DealersTab");
const DealerFormPage = page(() => import("@/features/dealers/DealerFormPage.jsx"), "DealerFormPage");
const DealerOverviewPage = page(() => import("@/features/dealers/DealerOverviewPage.jsx"), "DealerOverviewPage");

const TrucksPage = page(() => import("@/features/trucks/pages/TrucksPage/TrucksPage.jsx"), "TrucksPage");
const TruckFormPage = page(() => import("@/features/trucks/pages/TruckFormPage/TruckFormPage.jsx"), "TruckFormPage");
const TruckTripsPage = page(() => import("@/features/trips/TruckTripsPage.jsx"), "TruckTripsPage");
const TripDetailsPage = page(() => import("@/features/trips/TripDetailsPage.jsx"), "TripDetailsPage");
const ActiveTripsPage = page(() => import("@/features/trips/ActiveTripsPage.jsx"), "ActiveTripsPage");

const DriversPage = page(() => import("@/features/drivers/DriversPage.jsx"), "DriversPage");
const DriverFormPage = page(() => import("@/features/drivers/DriverFormPage.jsx"), "DriverFormPage");

const LanesTab = page(() => import("@/features/lanes/pages/LanesTab.jsx"), "LanesTab");
const LaneFormPage = page(() => import("@/features/lanes/LaneFormPage.jsx"), "LaneFormPage");
const LaneOverviewPage = page(() => import("@/features/lanes/LaneOverviewPage.jsx"), "LaneOverviewPage");

const DcsPage = page(() => import("@/features/dcs/DcsPage.jsx"), "DcsPage");
const DcFormPage = page(() => import("@/features/dcs/DcFormPage.jsx"), "DcFormPage");
const DcOverviewPage = page(() => import("@/features/dcs/DcOverviewPage.jsx"), "DcOverviewPage");

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-muted-foreground">
      <LoaderCircle className="size-6 animate-spin" aria-label="Loading page" />
    </div>
  );
}

// Signed-in layout: the shell (sidebar, header) stays on screen while a page loads.
function ProtectedLayout() {
  const { pathname } = useLocation();
  return (
    <ProtectedRoute>
      <AppShell>
        <RouteErrorBoundary resetKey={pathname}>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </RouteErrorBoundary>
      </AppShell>
    </ProtectedRoute>
  );
}

export function AppRouter() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Suspense fallback={<PageLoader />}>
              <LoginPage />
            </Suspense>
          </PublicRoute>
        }
      />

      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<Navigate to={P.companies} replace />} />
        <Route path={P.warRoom} element={<WarRoomPage />} />

        {/* Companies. No address carries an id: the selection lives in Redux (see app/navigation.jsx). */}
        <Route path={P.companies} element={<CompaniesPage />} />
        <Route path={P.companyNew} element={<CompanyFormPage />} />

        <Route element={<RequireScope keys={["companyId"]} />}>
          <Route path={P.companyEdit} element={<CompanyFormPage editing />} />

          {/* Clients */}
          <Route path={P.clients} element={<ClientsPage />} />
          <Route path={P.clientNew} element={<ClientFormPage />} />

          {/* Trucks, drivers and delivery challans */}
          <Route path={P.trucks} element={<TrucksPage />} />
          <Route path={P.truckNew} element={<TruckFormPage />} />
          <Route path={P.drivers} element={<DriversPage />} />
          <Route path={P.driverNew} element={<DriverFormPage />} />
          <Route path={P.dcs} element={<DcsPage />} />
          <Route path={P.dcNew} element={<DcFormPage />} />
          <Route path={P.activeTrips} element={<ActiveTripsPage />} />
        </Route>

        <Route element={<RequireScope keys={["companyId", "truckId"]} />}>
          <Route path={P.truckTrips} element={<TruckTripsPage />} />
        </Route>
        <Route element={<RequireScope keys={["companyId", "tripId"]} />}>
          <Route path={P.trip} element={<TripDetailsPage />} />
        </Route>
        <Route element={<RequireScope keys={["companyId", "dcId"]} />}>
          <Route path={P.dc} element={<DcOverviewPage />} />
        </Route>

        <Route element={<RequireScope keys={["companyId", "clientId"]} />}>
          {/* Client page: details on top, Factories, Dealers and Lanes tabs below */}
          <Route path={P.client} element={<ClientDetailLayout />}>
            <Route index element={<Navigate to="factories" replace />} />
            <Route path="factories" element={<FactoriesTab />} />
            <Route path="dealers" element={<DealersTab />} />
            <Route path="lanes" element={<LanesTab />} />
          </Route>
          <Route path={P.factoryNew} element={<FactoryFormPage />} />
          <Route path={P.dealerNew} element={<DealerFormPage />} />
          <Route path={P.laneNew} element={<LaneFormPage />} />
        </Route>

        <Route element={<RequireScope keys={["companyId", "clientId", "factoryId"]} />}>
          <Route path={P.factory} element={<FactoryOverviewPage />} />
          <Route path={P.factoryEdit} element={<FactoryFormPage editing />} />
          <Route path={P.factoryGeofence} element={<GeofenceMapEditorPage />} />
        </Route>
        <Route element={<RequireScope keys={["companyId", "clientId", "dealerId"]} />}>
          <Route path={P.dealer} element={<DealerOverviewPage />} />
          <Route path={P.dealerEdit} element={<DealerFormPage editing />} />
        </Route>
        <Route element={<RequireScope keys={["companyId", "clientId", "laneId"]} />}>
          <Route path={P.lane} element={<LaneOverviewPage />} />
          <Route path={P.laneEdit} element={<LaneFormPage editing />} />
        </Route>

        {/* Fallback (including old addresses with ids in them) */}
        <Route path="*" element={<Navigate to={P.companies} replace />} />
      </Route>
    </Routes>
  );
}
