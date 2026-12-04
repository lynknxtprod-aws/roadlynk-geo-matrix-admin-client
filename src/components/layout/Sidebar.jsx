import { useEffect, useState } from "react";
import { NavLink, useLocation, useMatch } from "react-router-dom";
import {
  Activity,
  Building2,
  Truck,
  LayoutDashboard,
  Handshake,
  Milestone,
  IdCard,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  LogOut,
} from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext.jsx";
function buildGroups(companyId) {
  const base = companyId ? `/companies/${encodeURIComponent(companyId)}` : "";
  return [
    {
      label: null,
      items: [
        { to: "/companies", label: "Companies", icon: Building2, exact: true },
        { to: "/war-room", label: "War Room", icon: Activity, exact: true },
      ],
    },
    ...(companyId
      ? [
          {
            label: "Workspace",
            items: [
              {
                to: base,
                label: "Overview",
                icon: LayoutDashboard,
                exact: true,
              },
              { to: `${base}/clients`, label: "Clients", icon: Handshake },
              {
                to: `${base}/distance-configurator`,
                label: "Distance Configurator",
                icon: Milestone,
              },
              { to: `${base}/trucks`, label: "Trucks", icon: Truck },
              { to: `${base}/drivers`, label: "Drivers", icon: IdCard },
              { to: `${base}/dc`, label: "Delivery challans", icon: FileText },
            ],
          },
        ]
      : []),
  ];
}
function SidebarBody({ expanded, mobile = false, onClose, pinned, onTogglePinned }) {
  const location = useLocation();
  const companyMatch = useMatch("/companies/:companyId/*");
  const groups = buildGroups(companyMatch?.params.companyId);
  const { logout } = useAuth();
  return (
    <div
      className={`flex h-full flex-col border-r border-border bg-card/95 backdrop-blur-xl ${expanded ? "items-stretch" : "items-center"}`}
    >
      <div className={`flex h-[4.5rem] w-full shrink-0 items-center justify-between gap-2 ${expanded ? "px-4" : "justify-center px-2"}`}>
        <NavLink
          to="/companies"
          onClick={onClose}
          className={`flex min-w-0 items-center ${expanded ? "" : "justify-center"}`}
        >
          <img
            src="/roadlynk-logo.png"
            alt="RoadLynk"
            className={`shrink-0 object-contain ${expanded ? "h-11 w-14" : "h-10 w-12"}`}
          />
          {expanded && <span className="ml-2 truncate font-logo text-base font-semibold">RoadLynk</span>}
        </NavLink>
        {mobile && (
          <button onClick={onClose} aria-label="Close navigation">
            <X className="size-5" />
          </button>
        )}
      </div>
      <nav
        aria-label="Main navigation"
        className={`w-full flex-1 overflow-y-auto border-t border-border/70 pb-2 pt-4 ${expanded ? "px-3" : "px-2"}`}
      >
        {groups.map((group, index) => (
          <div
            key={group.label ?? index}
            className={
              index ? (expanded ? "pt-5" : "mt-4 border-t border-border/70 pt-4") : ""
            }
          >
            {group.label && expanded && (
              <p className="mb-2 px-3 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground/80">
                {group.label}
              </p>
            )}
            <div
              className={`space-y-1.5 ${expanded ? "" : "flex flex-col items-center"}`}
            >
              {group.items.map((item, itemIndex) => {
                const Icon = item.icon;
                const active = item.exact
                  ? location.pathname === item.to
                  : location.pathname === item.to ||
                    location.pathname.startsWith(`${item.to}/`);
                return (
                  <NavLink
                    key={`${item.label}-${itemIndex}`}
                    to={item.to}
                    onClick={onClose}
                    title={item.label}
                    className={`flex h-11 items-center rounded-lg text-sm font-medium transition-all duration-200 ${expanded ? "w-full gap-3 px-3" : "w-11 justify-center"} ${active && index === 0 ? "accent-fill shadow-accent" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
                  >
                    <Icon className="size-[1.05rem] shrink-0" />
                    <span className={expanded ? "truncate" : "sr-only"}>
                      {item.label}
                    </span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <button
        type="button"
        onClick={logout}
        className={`m-3 mb-2 flex h-10 items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground ${expanded ? "justify-start gap-3 self-stretch px-3" : "w-11 justify-center"}`}
        aria-label="Log out"
        title="Log out"
      >
        <LogOut className="size-[1.05rem]" />
        {expanded && <span className="text-sm font-medium">Log out</span>}
      </button>
      {!mobile && (
        <button
          type="button"
          onClick={onTogglePinned}
          className={`m-3 mt-0 flex h-10 items-center rounded-lg border border-border bg-background text-muted-foreground shadow-sm transition-colors hover:border-accent/40 hover:text-foreground ${expanded ? "justify-start gap-3 self-stretch px-3" : "w-11 justify-center"}`}
          aria-label={pinned ? "Collapse navigation" : "Keep navigation open"}
          title={pinned ? "Collapse navigation" : "Keep navigation open"}
        >
          {pinned ? <PanelLeftClose className="size-[1.05rem]" /> : <PanelLeftOpen className="size-[1.05rem]" />}
          {expanded && <span className="text-sm font-medium">{pinned ? "Collapse" : "Keep open"}</span>}
        </button>
      )}
    </div>
  );
}
export function Sidebar({ onExpandedChange }) {
  const [pinned, setPinned] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const expanded = pinned || hovered;
  const togglePinned = () => setPinned((value) => !value);
  useEffect(() => {
    onExpandedChange?.(expanded);
  }, [expanded, onExpandedChange]);
  return (
    <>
      <aside
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={`fixed inset-y-0 left-0 z-[1600] hidden transition-[width] duration-300 lg:block ${expanded ? "w-[16.5rem] shadow-lift" : "w-[4.5rem]"}`}
      >
        <SidebarBody expanded={expanded} pinned={pinned} onTogglePinned={togglePinned} />
      </aside>
      <button
        className="fixed left-4 top-5 z-[1550] rounded-md bg-card p-2 shadow-sm lg:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation"
      >
        <span className="text-sm">Menu</span>
      </button>
      {mobileOpen && (
        <div className="fixed inset-0 z-[1700] lg:hidden">
          <button
            aria-label="Close menu"
            className="absolute inset-0 bg-foreground/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[17rem] shadow-lift">
            <SidebarBody expanded mobile onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
