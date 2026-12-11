import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Menu, ShieldCheck } from "lucide-react";
import { Sidebar } from "./Sidebar.jsx";
import { useCurrentCompany } from "./useCurrentCompany.js";
import { useClient } from "@/features/clients";
import { useRemembered } from "@/shared/lib/scope/scopeStore.js";

function getPageTitle(pathname) {
  if (pathname === "/companies") return "Companies";
  if (pathname === "/war-room") return "War Room";
  if (pathname === "/companies/new") return "Add company";
  if (/^\/companies\/[^/]+\/edit$/.test(pathname)) return "Edit company";
  if (pathname.endsWith("/trucks")) return "Trucks";
  if (/\/trucks\/[^/]+\/trips$/.test(pathname)) return "Truck trip history";
  if (pathname.includes("/trips/")) return "Trip details";
  if (pathname.includes("/trucks/")) return "Truck details";
  if (pathname.endsWith("/drivers")) return "Drivers";
  if (/\/factories\/[^/]+\/geofence$/.test(pathname)) return "Geofences";
  if (/\/factories\/new$/.test(pathname)) return "Add factory";
  if (/\/factories\/[^/]+/.test(pathname)) return "Factory";
  if (pathname.endsWith("/factories")) return "Factories";
  if (/\/dealers\/new$/.test(pathname)) return "Add dealer";
  if (/\/dealers\/[^/]+/.test(pathname)) return "Dealer";
  if (pathname.endsWith("/dealers")) return "Dealers";
  if (pathname.includes("/clients")) return "Clients";
  if (pathname.includes("/dc")) return "Delivery challans";
  return "RoadLynk";
}

const crumbLink = "shrink-0 text-slate-500 transition-colors hover:text-slate-900";
const Separator = () => <span className="font-medium text-slate-300">/</span>;

/** The client id in /companies/:companyId/clients/:clientId/..., if any. */
const clientIdIn = (pathname) => {
  const id = pathname.match(/^\/companies\/[^/]+\/clients\/([^/]+)/)?.[1];
  return id && id !== "new" ? decodeURIComponent(id) : null;
};

/** A factory, dealer or lane under a client: /clients/:clientId/(factories|dealers|lanes)/:id[/sub-page]. */
const childIn = (pathname) => {
  const match = pathname.match(/\/clients\/[^/]+\/(factories|dealers|lanes)(?:\/([^/]+))?(\/.+)?$/);
  if (!match) return null;
  const [, kind, id, rest] = match;
  return { kind, id: id && id !== "new" ? decodeURIComponent(id) : null, isNew: id === "new", rest: rest ?? "" };
};

const CHILD_PAGE = {
  "/edit": "Edit",
  "/geofence": "Geofences",
};

const CHILD_KIND = {
  factories: { list: "Factories", one: "Factory", add: "Add factory", name: (record) => record.factoryName },
  dealers: { list: "Dealers", one: "Dealer", add: "Add dealer", name: (record) => record.dealerName },
  lanes: { list: "Lanes", one: "Lane", add: "Add lane", name: (record) => `${record.from?.name || "Factory"} → ${record.to?.name || "Dealer"}` },
};

/** The factory, dealer or lane name, from the scope store: the page itself loads the record, so no extra request. */
function useChildName(child) {
  const record = useRemembered(child?.kind ?? "factories", child?.id);
  return record ? CHILD_KIND[child.kind].name(record) : null;
}

/**
 * Home / Companies / <company> / <section>, or inside a client:
 * … / Clients / <client> / Factories / <factory> / Geofences. The last crumb is the current page.
 */
function Breadcrumb({ pathname }) {
  const { companyId, company } = useCurrentCompany();
  const clientId = clientIdIn(pathname);
  const { data: client } = useClient(companyId, clientId);
  const child = clientId ? childIn(pathname) : null;
  const childName = useChildName(child);
  const crumbs = [];
  if (pathname.startsWith("/companies/")) {
    crumbs.push({ label: "Companies", to: "/companies" });
  }
  if (companyId) {
    const base = `/companies/${encodeURIComponent(companyId)}`;
    const name = company?.companyName ?? "Company";
    crumbs.push({ label: name, to: `${base}/clients` });
    if (clientId) {
      const clientBase = `${base}/clients/${encodeURIComponent(clientId)}`;
      crumbs.push({ label: "Clients", to: `${base}/clients` });
      crumbs.push({ label: client?.clientName ?? "Client", to: clientBase, truncate: true });
      if (child) {
        const listPath = `${clientBase}/${child.kind}`;
        const kind = CHILD_KIND[child.kind];
        crumbs.push({ label: kind.list, to: listPath });
        if (child.isNew) crumbs.push({ label: kind.add });
        if (child.id) {
          crumbs.push({ label: childName ?? kind.one, to: `${listPath}/${encodeURIComponent(child.id)}`, truncate: true });
          if (CHILD_PAGE[child.rest]) crumbs.push({ label: CHILD_PAGE[child.rest] });
        }
      } else {
        crumbs.push({ label: getPageTitle(pathname) });
      }
    } else {
      crumbs.push({ label: getPageTitle(pathname) });
    }
  } else {
    crumbs.push({ label: getPageTitle(pathname) });
  }

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
      <Link to="/companies" className="flex shrink-0 items-center text-slate-500 transition-colors hover:text-slate-900" title="Home">
        <Home className="size-4" />
        <span className="sr-only">Home</span>
      </Link>
      {crumbs.map((crumb, index) => {
        const last = index === crumbs.length - 1;
        return (
          <span key={`${crumb.label}-${index}`} className={`flex items-center gap-2 ${last ? "min-w-0" : "shrink-0"}`}>
            <Separator />
            {crumb.to && !last ? (
              <Link to={crumb.to} className={`${crumbLink} ${(index === 1 && companyId) || crumb.truncate ? "max-w-[14rem] truncate" : ""}`}>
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
