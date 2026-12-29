import { NavLink, useLocation } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  Building2,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  Handshake,
  IdCard,
  LogOut,
  Navigation,
  Truck,
  X,
} from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext.jsx";
import { PATHS } from "@/app/navigation.jsx";
import { CurrentCompanyCard } from "./CurrentCompanyCard.jsx";
import { useCurrentCompany } from "./useCurrentCompany.js";

const PRIMARY_ITEMS = [
  { to: PATHS.companies, label: "Companies", icon: Building2, matches: (path) => path === PATHS.companies || path.startsWith(`${PATHS.companies}/`) },
  { to: "/war-room", label: "War Room", icon: Activity, live: true, matches: (path) => path === "/war-room" },
];

const within = (path, prefixes) => prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

/** Links for the selected company, grouped by kind of work. `prefixes` are the pages each link covers. */
function companyGroups() {
  const link = (to, label, icon, prefixes) => ({ to, label, icon, matches: (path) => within(path, prefixes) });
  return [
    { label: "Setup", items: [link(PATHS.clients, "Clients", Handshake, [PATHS.clients, PATHS.client, PATHS.companyEdit])] },
    {
      label: "Fleet",
      items: [
        link(PATHS.trucks, "Trucks", Truck, [PATHS.trucks, "/truck", PATHS.trip]),
        link(PATHS.drivers, "Drivers", IdCard, [PATHS.drivers]),
      ],
    },
    {
      label: "Operations",
      items: [
        link(PATHS.dcs, "Delivery challans", FileText, [PATHS.dcs]),
        link(PATHS.activeTrips, "Active trips", Navigation, [PATHS.activeTrips]),
      ],
    },
  ];
}

// Faint truck silhouette in the lower-left corner of the sidebar.
function TruckWatermark() {
  return (
    <svg className="pointer-events-none absolute -bottom-2 -left-4 h-44 w-64 text-white/[0.045]" viewBox="0 0 280 160" fill="none" aria-hidden="true">
      <path d="M10 135H270" stroke="currentColor" strokeWidth="2" strokeDasharray="6 6" />
      <rect x="18" y="42" width="146" height="72" rx="6" fill="currentColor" />
      <path d="M170 62H214C220 62 225 65 228 70L242 92C244 95 245 98 245 102V114H170V62Z" fill="currentColor" />
      <path d="M180 70H212L224 89H180V70Z" fill="#0F172A" />
      <circle cx="52" cy="118" r="15" fill="#0F172A" stroke="currentColor" strokeWidth="5" />
      <circle cx="136" cy="118" r="15" fill="#0F172A" stroke="currentColor" strokeWidth="5" />
      <circle cx="214" cy="118" r="15" fill="#0F172A" stroke="currentColor" strokeWidth="5" />
    </svg>
  );
}

/** Top-level item: red gradient pill when active. */
function PrimaryLink({ item, active, expanded, onClose }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end
      onClick={onClose}
      title={item.label}
      className={`group flex items-center rounded-xl text-sm transition-all ${expanded ? "justify-between px-3.5 py-2.5" : "mx-auto size-11 justify-center"} ${
        active
          ? "bg-gradient-to-r from-red-600 to-red-700 font-semibold text-white shadow-lg shadow-red-600/25"
          : "font-medium text-slate-300 hover:bg-white/[0.07] hover:text-white"
      }`}
    >
      <span className="flex min-w-0 items-center gap-3">
        <Icon className={`size-4 shrink-0 transition-colors ${active ? "text-white" : "text-slate-400 group-hover:text-red-400"}`} />
        <span className={expanded ? "truncate" : "sr-only"}>{item.label}</span>
      </span>
      {expanded && item.live && (
        <span className="rounded-md border border-emerald-400/20 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">LIVE</span>
      )}
    </NavLink>
  );
}

/** Company-level item: thin red bar on the left when active, so it reads as a sub-level. */
function CompanyLink({ item, active, expanded, onClose }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end
      onClick={onClose}
      title={item.label}
      aria-current={active ? "page" : undefined}
      className={`group relative flex items-center rounded-lg text-sm transition-colors ${expanded ? "gap-3 px-3.5 py-2" : "mx-auto size-10 justify-center"} ${
        active ? "bg-white/[0.08] font-semibold text-white" : "font-medium text-slate-400 hover:bg-white/[0.05] hover:text-white"
      }`}
    >
      {active && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-red-500" aria-hidden="true" />}
      <Icon className={`size-4 shrink-0 ${active ? "text-red-400" : "text-slate-500 group-hover:text-slate-300"}`} />
      <span className={expanded ? "truncate" : "sr-only"}>{item.label}</span>
    </NavLink>
  );
}

function SidebarBody({ expanded, mobile = false, onClose, onToggleCollapsed }) {
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const current = useCurrentCompany();
  const groups = current.companyId ? companyGroups() : [];

  return (
    <div className="relative flex h-full select-none flex-col justify-between overflow-hidden bg-gradient-to-b from-slate-900 via-[#161E31] to-[#090E1A] text-white shadow-xl">
      {expanded && <TruckWatermark />}

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        {/* Brand */}
        <div className={`flex h-16 shrink-0 items-center border-b border-white/10 ${expanded ? "justify-between px-4" : "justify-center px-2"}`}>
          <NavLink to={PATHS.companies} onClick={onClose} className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-white p-1 shadow-sm">
              <img src="/roadlynk-logo.png" alt="RoadLynk" className="size-full object-contain" />
            </span>
            {expanded && (
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[17px] font-extrabold leading-none tracking-tight">
                  Road<span className="text-red-500">Lynk</span>
                </span>
                <span className="mt-1 truncate text-[10px] font-medium uppercase tracking-widest text-slate-400">Geo-Matrix Admin</span>
              </span>
            )}
          </NavLink>
          {mobile && (
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close navigation">
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Top-level navigation */}
        <nav aria-label="Main navigation" className={`mt-1 shrink-0 space-y-1.5 ${expanded ? "p-3.5" : "px-2 py-3.5"}`}>
          {PRIMARY_ITEMS.map((item) => (
            <PrimaryLink key={item.to} item={item} active={item.matches(pathname)} expanded={expanded} onClose={onClose} />
          ))}
        </nav>

        {current.companyId && (
          <>
            {/* Which company these links belong to */}
            <div className={`relative z-20 shrink-0 border-t border-white/10 ${expanded ? "px-3.5 pt-4" : "px-2 pt-3.5"}`}>
              <CurrentCompanyCard company={current.company} isLoading={current.isLoading} expanded={expanded} />
              {expanded && (
                <NavLink
                  to={PATHS.companies}
                  onClick={onClose}
                  className="mt-2 flex items-center gap-1.5 px-1 text-xs font-medium text-slate-400 transition-colors hover:text-white"
                >
                  <ArrowLeft className="size-3.5" />
                  All companies
                </NavLink>
              )}
            </div>

            {/* That company's sections */}
            <nav aria-label="Company navigation" className={`min-h-0 flex-1 overflow-y-auto ${expanded ? "px-3.5 pb-3.5 pt-5" : "px-2 py-3"}`}>
              {groups.map((group, index) => (
                <div key={group.label ?? index} className={index ? (expanded ? "mt-4" : "mt-3 border-t border-white/10 pt-3") : ""}>
                  {group.label && expanded && (
                    <p className="mb-1.5 px-3.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{group.label}</p>
                  )}
                  <div className="space-y-0.5">
                    {group.items.map((item) => (
                      <CompanyLink key={item.to} item={item} active={item.matches(pathname)} expanded={expanded} onClose={onClose} />
                    ))}
                  </div>
                </div>
              ))}
            </nav>
          </>
        )}
      </div>

      {/* Log out and collapse */}
      <div className={`relative z-10 flex items-center gap-2 border-t border-white/10 bg-[#090E1A]/60 p-3.5 ${expanded ? "justify-between" : "flex-col"}`}>
        <button
          type="button"
          onClick={logout}
          title="Log out"
          aria-label="Log out"
          className={`flex items-center gap-2.5 rounded-xl py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white ${expanded ? "flex-1 px-3" : "size-11 justify-center"}`}
        >
          <LogOut className="size-4 shrink-0 text-slate-400" />
          {expanded && <span className="truncate">Log out</span>}
        </button>
        {!mobile && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            title={expanded ? "Collapse sidebar" : "Expand sidebar"}
            aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
            className="inline-flex shrink-0 items-center justify-center rounded-xl p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            {expanded ? <ChevronsLeft className="size-4" /> : <ChevronsRight className="size-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Desktop: fixed sidebar that collapses to icons. Mobile: slide-in drawer.
 * Collapsed and mobile-open state live in AppShell, so the header can toggle them.
 */
export function Sidebar({ collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }) {
  return (
    <>
      <aside className={`fixed inset-y-0 left-0 z-[1600] hidden transition-[width] duration-300 ease-out print:hidden lg:block ${collapsed ? "w-[4.625rem]" : "w-64"}`}>
        <SidebarBody expanded={!collapsed} onToggleCollapsed={onToggleCollapsed} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[1700] lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="absolute inset-y-0 left-0 w-64">
            <SidebarBody expanded mobile onClose={onCloseMobile} />
          </div>
        </div>
      )}
    </>
  );
}
