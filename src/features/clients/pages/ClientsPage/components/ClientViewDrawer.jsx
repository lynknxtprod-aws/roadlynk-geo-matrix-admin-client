import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronRight, Factory, Mail, MapPin, Phone, Radius, Store, UserRound } from "lucide-react";
import { SideDrawer, drawerButton } from "@/shared/components/common/SideDrawer.jsx";
import { formatPhoneDisplay } from "@/shared/utils/formatPhone.js";
import { formatClientAddress } from "../../../clients.domain.js";
import { CodeBadge } from "@/shared/components/common/CodeBadge.jsx";

function Detail({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        <div className="mt-0.5 break-words text-sm font-medium text-slate-900">{children}</div>
      </div>
    </div>
  );
}

function ManageLink({ to, state, icon: Icon, title, description }) {
  return (
    <Link
      to={to}
      state={state}
      className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-all hover:border-red-200 hover:bg-red-50/40"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-slate-900">{title}</span>
        <span className="block text-xs text-slate-500">{description}</span>
      </span>
      <ChevronRight className="size-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-red-600" />
    </Link>
  );
}

/** Read-only client details, with links to the client's factories and dealers. */
export function ClientViewDrawer({ open, client, onClose }) {
  const { companyId } = useParams();
  const navigate = useNavigate();
  if (!client) return null;

  const base = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(client._id)}`;
  const linkState = { clientName: client.clientName };

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      eyebrow="Client profile"
      title={client.clientName}
      footer={
        <>
          <button type="button" onClick={onClose} className={drawerButton.secondary}>
            Close
          </button>
          <button type="button" onClick={() => navigate(`${base}/factories`, { state: linkState })} className={drawerButton.primary}>
            Open client
          </button>
        </>
      }
    >
      <div className="space-y-6 p-6">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Client code</span>
          <CodeBadge code={client.clientCode} />
        </div>

        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
          <Detail icon={UserRound} label="Contact person">{client.contactPerson || "—"}</Detail>
          <Detail icon={Phone} label="Phone">
            {client.phone ? (
              <a href={`tel:${client.phone}`} className="font-mono hover:text-red-600">
                {formatPhoneDisplay(client.phone)}
              </a>
            ) : (
              "—"
            )}
          </Detail>
          <Detail icon={Mail} label="Email">
            {client.email ? (
              <a href={`mailto:${client.email}`} className="hover:text-red-600">
                {client.email}
              </a>
            ) : (
              "—"
            )}
          </Detail>
          <Detail icon={Radius} label="Zone radius">{client.zoneKm} km</Detail>
          <Detail icon={MapPin} label="Head office">{formatClientAddress(client.headOffice)}</Detail>
        </div>

        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Manage</p>
          <div className="space-y-2.5">
            <ManageLink to={`${base}/factories`} state={linkState} icon={Factory} title="Factories" description="Pickup sites and their geofences" />
            <ManageLink to={`${base}/dealers`} state={linkState} icon={Store} title="Dealers" description="Delivery points for this client" />
          </div>
        </div>
      </div>
    </SideDrawer>
  );
}
