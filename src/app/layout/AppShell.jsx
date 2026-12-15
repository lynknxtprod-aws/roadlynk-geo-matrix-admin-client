import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Menu, ShieldCheck } from "lucide-react";
import { Sidebar } from "./Sidebar.jsx";
import { useCurrentCompany } from "./useCurrentCompany.js";
import { useClient } from "@/features/clients";
import { useRemembered } from "@/shared/lib/scope/scopeStore.js";
import { PATHS, useScope } from "@/app/navigation.jsx";

// Titles of company pages outside a client.
const PAGE_TITLES = {
  [PATHS.companies]: "Companies",
  [PATHS.companyNew]: "Add company",
  [PATHS.warRoom]: "War Room",
  [PATHS.companyEdit]: "Edit company",
  [PATHS.clients]: "Clients",
  [PATHS.clientNew]: "Add client",
  [PATHS.trucks]: "Trucks",
  [PATHS.truckNew]: "Add truck",
  [PATHS.truckTrips]: "Truck trip history",
  [PATHS.trip]: "Trip details",
  [PATHS.drivers]: "Drivers",
  [PATHS.driverNew]: "Add driver",
  [PATHS.dcs]: "Delivery challans",
  [PATHS.dcNew]: "Create delivery challan",
  [PATHS.dc]: "Delivery challan",
};

const crumbLink = "shrink-0 text-slate-500 transition-colors hover:text-slate-900";
const Separator = () => <span className="font-medium text-slate-300">/</span>;

const CHILD_KIND = {
  factories: { list: "Factories", one: "Factory", add: "Add factory", listPath: PATHS.clientFactories, onePath: PATHS.factory, idKey: "factoryId", name: (record) => record.factoryName },
  dealers: { list: "Dealers", one: "Dealer", add: "Add dealer", listPath: PATHS.clientDealers, onePath: PATHS.dealer, idKey: "dealerId", name: (record) => record.dealerName },
  lanes: { list: "Lanes", one: "Lane", add: "Add lane", listPath: PATHS.clientLanes, onePath: PATHS.lane, idKey: "laneId", name: (record) => `${record.from?.name || "Factory"} → ${record.to?.name || "Dealer"}` },
};

/** Client pages: which factory/dealer/lane page this is, and the extra crumb for sub-pages. */
const CLIENT_PAGES = {
  [PATHS.clientFactories]: { kind: "factories" },
  [PATHS.factoryNew]: { kind: "factories", isNew: true },
  [PATHS.factory]: { kind: "factories", one: true },
  [PATHS.factoryEdit]: { kind: "factories", one: true, sub: "Edit" },
  [PATHS.factoryGeofence]: { kind: "factories", one: true, sub: "Geofences" },
  [PATHS.clientDealers]: { kind: "dealers" },
  [PATHS.dealerNew]: { kind: "dealers", isNew: true },
  [PATHS.dealer]: { kind: "dealers", one: true },
  [PATHS.dealerEdit]: { kind: "dealers", one: true, sub: "Edit" },
  [PATHS.clientLanes]: { kind: "lanes" },
  [PATHS.laneNew]: { kind: "lanes", isNew: true },
  [PATHS.lane]: { kind: "lanes", one: true },
  [PATHS.laneEdit]: { kind: "lanes", one: true, sub: "Edit" },
};

/**
 * Home / Companies / <company> / <section>, or inside a client:
 * … / Clients / <client> / Factories / <factory> / Geofences. The last crumb is the current page.
 */
function Breadcrumb({ pathname }) {
  const current = useCurrentCompany();
  // The Companies list and the War Room span all companies: their breadcrumb is just
  // Home / <page>, even though the sidebar keeps showing the selected company.
  const companyId = pathname === PATHS.warRoom || pathname === PATHS.companies ? null : current.companyId;
  const company = current.company;
  const scope = useScope();
  const clientPage = companyId ? CLIENT_PAGES[pathname] : null;
  const inClient = Boolean(clientPage) || pathname === PATHS.client;
  const clientId = inClient ? scope.clientId : null;
  const { data: client } = useClient(companyId, clientId);
  const kind = clientPage ? CHILD_KIND[clientPage.kind] : null;
  const childId = clientPage?.one ? scope[kind.idKey] : null;
  const childRecord = useRemembered(clientPage?.kind ?? "factories", childId);
  const crumbs = [];
  if (companyId) {
    crumbs.push({ label: "Companies", to: PATHS.companies });
    crumbs.push({ label: company?.companyName ?? "Company", to: PATHS.clients });
    if (clientId) {
      crumbs.push({ label: "Clients", to: PATHS.clients });
      crumbs.push({ label: client?.clientName ?? "Client", to: PATHS.clientFactories, truncate: true });
      if (kind) {
        crumbs.push({ label: kind.list, to: kind.listPath });
        if (clientPage.isNew) crumbs.push({ label: kind.add });
        if (childId) {
          crumbs.push({ label: (childRecord && kind.name(childRecord)) ?? kind.one, to: kind.onePath, truncate: true });
          if (clientPage.sub) crumbs.push({ label: clientPage.sub });
        }
      }
    } else {
      crumbs.push({ label: PAGE_TITLES[pathname] ?? "RoadLynk" });
    }
  } else {
    crumbs.push({ label: PAGE_TITLES[pathname] ?? "RoadLynk" });
  }

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
      <Link to={PATHS.companies} className="flex shrink-0 items-center text-slate-500 transition-colors hover:text-slate-900" title="Home">
        <Home className="size-4" />
        <span className="sr-only">Home</span>
      </Link>
      {crumbs.map((crumb, index) => {
        const last = index === crumbs.length - 1;
        return (
          <span key={`${crumb.label}-${index}`} className={`flex items-center gap-2 ${last ? "min-w-0" : "shrink-0"}`}>
            <Separator />
            {crumb.to && !last ? (
              <Link to={crumb.to} className={`${crumbLink} ${index === 1 || crumb.truncate ? "max-w-[14rem] truncate" : ""}`}>
                {crumb.label}
              </Link>
            ) : (
              <span className="truncate font-semibold text-slate-800" aria-current="page">
                {crumb.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }) {
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => setMobileOpen(false), [pathname]);

  return (
    <div className="min-h-screen bg-white">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div
        className={`relative flex min-h-screen min-w-0 flex-col transition-[padding] duration-300 ease-out print:!pl-0 ${collapsed ? "lg:pl-[4.625rem]" : "lg:pl-64"}`}
      >
        <header className="sticky top-0 z-[1500] flex h-16 items-center justify-between gap-3 border-b border-slate-200/90 bg-white px-4 print:hidden sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              className="hidden rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:inline-flex"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <Menu className="size-4" />
            </button>
            <Breadcrumb pathname={pathname} />
          </div>
          <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white sm:inline-flex">
            <ShieldCheck className="size-3.5 text-red-400" />
            <span>Geo-Matrix Admin</span>
          </div>
        </header>
        <main className="relative min-w-0 flex-1 px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
