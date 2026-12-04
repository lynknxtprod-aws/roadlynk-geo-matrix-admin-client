import { useState } from "react";
import { useLocation, Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Sidebar } from "./Sidebar.jsx";
import { HealthDot } from "../ui/HealthDot.jsx";
function getPageTitle(pathname) {
  if (pathname === "/companies") return "Companies";
  if (pathname === "/war-room") return "War Room";
  if (pathname === "/companies/new") return "Add company";
  if (pathname.endsWith("/edit")) return "Edit company";
  if (pathname.endsWith("/trucks")) return "Trucks";
  if (/\/trucks\/[^/]+\/trips$/.test(pathname)) return "Truck trip history";
  if (pathname.includes("/trips/")) return "Trip details";
  if (pathname.includes("/trucks/")) return "Truck details";
  if (pathname.endsWith("/drivers")) return "Drivers";
  if (pathname.includes("/clients")) return "Clients";
  if (pathname.includes("/distance-configurator"))
    return "Distance Configurator";
  if (pathname.includes("/dc")) return "Delivery challans";
  return "RoadLynk";
}
export function AppShell({ children }) {
  const { pathname } = useLocation();
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  return (
    <div className="min-h-screen bg-background">
      <Sidebar onExpandedChange={setSidebarExpanded} />
      <div className={`relative flex min-h-screen flex-col transition-[padding] duration-300 print:!pl-0 ${sidebarExpanded ? "lg:pl-[16.5rem]" : "lg:pl-[4.5rem]"}`}>
        <header className="sticky top-0 z-[1500] border-b border-border/70 bg-card/95 shadow-sm backdrop-blur-xl print:hidden">
          <div className="flex h-[4.5rem] items-center gap-4 px-5 sm:px-9">
            {pathname.startsWith("/companies/") && (
              <Link
                to="/companies"
                aria-label="All companies"
                className="hidden size-9 shrink-0 items-center justify-center rounded-md border border-input bg-background text-foreground shadow-sm transition-colors hover:bg-secondary sm:inline-flex"
              >
                <ArrowLeft className="size-4" />
              </Link>
            )}
            <div className="min-w-0 flex-1 pl-12 lg:pl-0">
              <p className="eyebrow truncate text-accent">
                GEO-MATRIX ADMIN PANEL
              </p>
              <p className="truncate font-display text-xl font-semibold tracking-tight">
                {getPageTitle(pathname)}
              </p>
            </div>
            <HealthDot />
          </div>
        </header>
        <main className="relative flex-1 px-5 py-9 sm:px-9">{children}</main>
      </div>
    </div>
  );
}
