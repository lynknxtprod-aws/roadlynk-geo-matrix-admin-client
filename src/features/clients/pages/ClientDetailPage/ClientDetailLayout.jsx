import { Suspense } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useScope } from "@/app/navigation.jsx";
import { Factory, LoaderCircle, Route, Mail, MapPin, Phone, Radius, RefreshCw, Store, UserRound } from "lucide-react";
import { formatPhoneDisplay } from "@/shared/utils/formatPhone.js";
import { useClient } from "../../hooks/useClientDetails.js";
import { formatClientAddress } from "../../clients.domain.js";
import { CodeBadge } from "@/shared/components/common/CodeBadge.jsx";

function Meta({ icon: Icon, children }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="size-3.5 shrink-0 text-slate-400" />
      {children}
    </span>
  );
}

function Tab({ to, icon: Icon, label }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `-mb-px inline-flex items-center gap-2 border-b-[3px] px-1 pb-3.5 pt-4 text-sm transition-colors ${
          isActive ? "border-red-600 font-bold text-slate-900" : "border-transparent font-semibold text-slate-500 hover:text-slate-800"
        }`
      }
    >
      <Icon className="size-4" />
      {label}
    </NavLink>
  );
}

/** Client page: the client's details on top, Factories, Dealers and Lanes as tabs below. */
export function ClientDetailLayout() {
  const { companyId, clientId } = useScope();
  const { data: client, error, isLoading, mutate } = useClient(companyId, clientId);

  if (error && !client) {
    return (
      <section className="mx-auto max-w-7xl px-6 py-14 text-center">
        <h1 className="text-sm font-bold text-slate-900">Couldn't load this client</h1>
        <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">{error.message}</p>
        <button
          type="button"
          onClick={() => mutate()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-[6px] border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="size-3.5" />
          Try again
        </button>
      </section>
    );
  }

  const address = client ? formatClientAddress(client.headOffice) : "";

  return (
    <section className="mx-auto max-w-7xl">
      <header className="pb-5">
        {isLoading && !client ? (
          <div className="space-y-2" aria-busy="true" aria-label="Loading client">
            <div className="h-7 w-64 animate-pulse rounded bg-slate-100" />
            <div className="h-4 w-96 max-w-full animate-pulse rounded bg-slate-100" />
          </div>
        ) : (
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{client?.clientName}</h1>
              <CodeBadge code={client?.clientCode} />
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
              {client?.contactPerson && <Meta icon={UserRound}>{client.contactPerson}</Meta>}
              {client?.phone && <Meta icon={Phone}><span className="font-mono">{formatPhoneDisplay(client.phone)}</span></Meta>}
              {client?.email && <Meta icon={Mail}>{client.email}</Meta>}
              <Meta icon={Radius}>Zone {client?.zoneKm} km</Meta>
              {address && <Meta icon={MapPin}>{address}</Meta>}
            </div>
          </div>
        )}
      </header>

      <div>
        <nav aria-label="Client sections" className="mb-5 flex gap-7 border-b border-slate-200">
          <Tab to="factories" icon={Factory} label="Factories" />
          <Tab to="dealers" icon={Store} label="Dealers" />
          <Tab to="lanes" icon={Route} label="Lanes" />
        </nav>
        <Suspense
          fallback={
            <div className="grid min-h-48 place-items-center">
              <LoaderCircle className="size-5 animate-spin text-slate-400" />
            </div>
          }
        >
          <Outlet context={{ client, clientName: client?.clientName }} />
        </Suspense>
      </div>
    </section>
  );
}
