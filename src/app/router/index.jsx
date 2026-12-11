import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { LoaderCircle } from "lucide-react";

import { AppShell } from "@/app/layout/AppShell.jsx";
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

const DriversPage = page(() => import("@/features/drivers/DriversPage.jsx"), "DriversPage");
const DriverFormPage = page(() => import("@/features/drivers/DriverFormPage.jsx"), "DriverFormPage");

const LanesTab = page(() => import("@/features/lanes/pages/LanesTab.jsx"), "LanesTab");
const LaneFormPage = page(() => import("@/features/lanes/LaneFormPage.jsx"), "LaneFormPage");
const LaneOverviewPage = page(() => import("@/features/lanes/LaneOverviewPage.jsx"), "LaneOverviewPage");

const DcsPage = page(() => import("@/features/dcs/DcsPage.jsx"), "DcsPage");
const DcFormPage = page(() => import("@/features/dcs/DcFormPage.jsx"), "DcFormPage");
const DcOverviewPage = page(() => import("@/features/dcs/DcOverviewPage.jsx"), "DcOverviewPage");

// The distance configurator moved into each client (Lanes tab); old links land there.
function OldLanesRedirect() {
  const { companyId, clientId, "*": rest } = useParams();
  const base = `/companies/${encodeURIComponent(companyId)}`;
  return <Navigate to={clientId ? `${base}/clients/${encodeURIComponent(clientId)}/lanes${rest ? `/${rest}` : ""}` : `${base}/clients`} replace />;
}

// A company has no overview page: opening a company lands on its Clients.
function CompanyHome() {
  const { companyId } = useParams();
  return <Navigate to={`/companies/${encodeURIComponent(companyId)}/clients`} replace />;
}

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

const CLIENT = "/companies/:companyId/clients/:clientId";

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
        <Route path="/" element={<Navigate to="/companies" replace />} />
        <Route path="/war-room" element={<WarRoomPage />} />

        {/* Companies */}
        <Route path="/companies" element={<CompaniesPage />} />
        <Route path="/companies/new" element={<CompanyFormPage />} />
        <Route path="/companies/:companyId" element={<CompanyHome />} />
        <Route path="/companies/:companyId/edit" element={<CompanyFormPage editing />} />

        {/* Clients */}
        <Route path="/companies/:companyId/clients" element={<ClientsPage />} />
        <Route path="/companies/:companyId/clients/new" element={<ClientFormPage />} />

        {/* Client page: details on top, Factories, Dealers and Lanes tabs below */}
        <Route path={CLIENT} element={<ClientDetailLayout />}>
          <Route index element={<Navigate to="factories" replace />} />
          <Route path="factories" element={<FactoriesTab />} />
          <Route path="dealers" element={<DealersTab />} />
          <Route path="lanes" element={<LanesTab />} />
        </Route>

        {/* Factories */}
        <Route path={`${CLIENT}/factories/new`} element={<FactoryFormPage />} />
        <Route path={`${CLIENT}/factories/:factoryId`} element={<FactoryOverviewPage />} />
        <Route path={`${CLIENT}/factories/:factoryId/edit`} element={<FactoryFormPage editing />} />
        <Route path={`${CLIENT}/factories/:factoryId/geofence`} element={<GeofenceMapEditorPage />} />

        {/* Dealers */}
        <Route path={`${CLIENT}/dealers/new`} element={<DealerFormPage />} />
        <Route path={`${CLIENT}/dealers/:dealerId`} element={<DealerOverviewPage />} />
        <Route path={`${CLIENT}/dealers/:dealerId/edit`} element={<DealerFormPage editing />} />

        {/* Trucks and trips */}
        <Route path="/companies/:companyId/trucks" element={<TrucksPage />} />
        <Route path="/companies/:companyId/trucks/new" element={<TruckFormPage />} />
        <Route path="/companies/:companyId/trucks/:truckId/trips" element={<TruckTripsPage />} />
        <Route path="/companies/:companyId/trips/:tripId" element={<TripDetailsPage />} />

        {/* Drivers */}
        <Route path="/companies/:companyId/drivers" element={<DriversPage />} />
        <Route path="/companies/:companyId/drivers/new" element={<DriverFormPage />} />

        {/* Lanes (distance configuration) of a client */}
        <Route path={`${CLIENT}/lanes/new`} element={<LaneFormPage />} />
        <Route path={`${CLIENT}/lanes/:laneId`} element={<LaneOverviewPage />} />
        <Route path={`${CLIENT}/lanes/:laneId/edit`} element={<LaneFormPage editing />} />
        <Route path="/companies/:companyId/distance-configurator" element={<OldLanesRedirect />} />
        <Route path="/companies/:companyId/distance-configurator/clients/:clientId/lanes/*" element={<OldLanesRedirect />} />

        {/* Distribution centres */}
        <Route path="/companies/:companyId/dc" element={<DcsPage />} />
        <Route path="/companies/:companyId/dc/new" element={<DcFormPage />} />
        <Route path="/companies/:companyId/dc/:dcId" element={<DcOverviewPage />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/companies" replace />} />
      </Route>
    </Routes>
  );
}
