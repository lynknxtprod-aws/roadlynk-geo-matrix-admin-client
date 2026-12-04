import { Navigate, Route, Routes } from "react-router-dom";

import { AppShell } from "../components/layout/AppShell.jsx";
import { LoginPage } from "../features/auth/LoginPage.jsx";
import { RequireAuth } from "../features/auth/RequireAuth.jsx";

import { CompaniesPage } from "../features/companies/CompaniesPage.jsx";
import { CompanyFormPage } from "../features/companies/CompanyFormPage.jsx";
import { CompanyOverviewPage } from "../features/companies/CompanyOverviewPage.jsx";

import { ClientsPage } from "../features/clients/ClientsPage.jsx";
import { ClientFormPage } from "../features/clients/ClientFormPage.jsx";

import { FactoriesPage } from "../features/factories/FactoriesPage.jsx";
import { FactoryFormPage } from "../features/factories/FactoryFormPage.jsx";
import { FactoryOverviewPage } from "../features/factories/FactoryOverviewPage.jsx";
import { GeofenceMapEditorPage } from "../features/factories/GeofenceMapEditorPage.jsx";

import { DealersPage } from "../features/dealers/DealersPage.jsx";
import { DealerFormPage } from "../features/dealers/DealerFormPage.jsx";
import { DealerOverviewPage } from "../features/dealers/DealerOverviewPage.jsx";

import { DistanceConfiguratorPage } from "../features/lanes/DistanceConfiguratorPage.jsx";
import { LanesPage } from "../features/lanes/LanesPage.jsx";
import { LaneFormPage } from "../features/lanes/LaneFormPage.jsx";
import { LaneOverviewPage } from "../features/lanes/LaneOverviewPage.jsx";

import { TrucksPage } from "../features/trucks/TrucksPage.jsx";
import { TruckFormPage } from "../features/trucks/TruckFormPage.jsx";
import { TruckTripsPage } from "../features/trips/TruckTripsPage.jsx";
import { TripDetailsPage } from "../features/trips/TripDetailsPage.jsx";
import { DriversPage } from "../features/drivers/DriversPage.jsx";
import { DriverFormPage } from "../features/drivers/DriverFormPage.jsx";

import { DcsPage } from "../features/dcs/DcsPage.jsx";
import { DcFormPage } from "../features/dcs/DcFormPage.jsx";
import { DcOverviewPage } from "../features/dcs/DcOverviewPage.jsx";
import { WarRoomPage } from "../features/war-room/WarRoomPage.jsx";


export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="*"
        element={
          <RequireAuth>
            <ProtectedApp />
          </RequireAuth>
        }
      />
    </Routes>
  );
}

function ProtectedApp() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/companies" replace />} />

        {/* Companies */}
        <Route path="/companies" element={<CompaniesPage />} />
        <Route path="/war-room" element={<WarRoomPage />} />

        <Route path="/companies/new" element={<CompanyFormPage />} />

        <Route path="/companies/:companyId" element={<CompanyOverviewPage />} />

        <Route
          path="/companies/:companyId/edit"
          element={<CompanyFormPage editing />}
        />

        {/* Clients */}
        <Route path="/companies/:companyId/clients" element={<ClientsPage />} />

        <Route
          path="/companies/:companyId/clients/new"
          element={<ClientFormPage />}
        />

        {/* Factories */}
        <Route
          path="/companies/:companyId/clients/:clientId/factories"
          element={<FactoriesPage />}
        />

        <Route
          path="/companies/:companyId/clients/:clientId/factories/new"
          element={<FactoryFormPage />}
        />

        <Route
          path="/companies/:companyId/clients/:clientId/factories/:factoryId"
          element={<FactoryOverviewPage />}
        />

        <Route
          path="/companies/:companyId/clients/:clientId/factories/:factoryId/edit"
          element={<FactoryFormPage editing />}
        />

        <Route
          path="/companies/:companyId/clients/:clientId/factories/:factoryId/geofence"
          element={<GeofenceMapEditorPage />}
        />

        {/* Dealers */}
        <Route
          path="/companies/:companyId/clients/:clientId/dealers"
          element={<DealersPage />}
        />
        <Route
          path="/companies/:companyId/clients/:clientId/dealers/new"
          element={<DealerFormPage />}
        />
        <Route
          path="/companies/:companyId/clients/:clientId/dealers/:dealerId"
          element={<DealerOverviewPage />}
        />
        <Route
          path="/companies/:companyId/clients/:clientId/dealers/:dealerId/edit"
          element={<DealerFormPage editing />}
        />

        {/* Other modules */}
        {/* Trucks */}
        <Route
          path="/companies/:companyId/trucks"
          element={<TrucksPage />}
        />
        <Route
          path="/companies/:companyId/trucks/new"
          element={<TruckFormPage />}
        />
        <Route
          path="/companies/:companyId/trucks/:truckId/trips"
          element={<TruckTripsPage />}
        />
        <Route
          path="/companies/:companyId/trips/:tripId"
          element={<TripDetailsPage />}
        />

        {/* Drivers */}
        <Route
          path="/companies/:companyId/drivers"
          element={<DriversPage />}
        />
        <Route
          path="/companies/:companyId/drivers/new"
          element={<DriverFormPage />}
        />

        <Route
          path="/companies/:companyId/distance-configurator"
          element={<DistanceConfiguratorPage />}
        />
        <Route
          path="/companies/:companyId/distance-configurator/clients/:clientId/lanes"
          element={<LanesPage />}
        />
        <Route
          path="/companies/:companyId/distance-configurator/clients/:clientId/lanes/new"
          element={<LaneFormPage />}
        />
        <Route
          path="/companies/:companyId/distance-configurator/clients/:clientId/lanes/:laneId"
          element={<LaneOverviewPage />}
        />
        <Route
          path="/companies/:companyId/distance-configurator/clients/:clientId/lanes/:laneId/edit"
          element={<LaneFormPage editing />}
        />

        <Route path="/companies/:companyId/dc" element={<DcsPage />} />
        <Route path="/companies/:companyId/dc/new" element={<DcFormPage />} />
        <Route path="/companies/:companyId/dc/:dcId" element={<DcOverviewPage />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/companies" replace />} />
      </Routes>
    </AppShell>
  );
}
