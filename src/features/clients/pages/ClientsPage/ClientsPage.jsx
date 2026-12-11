import { useCallback, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Eye, Handshake } from "lucide-react";
import { DataList } from "@/shared/components/common/DataList.jsx";
import { listButton } from "@/shared/components/common/ListStates.jsx";
import { PageHeader } from "@/shared/components/common/PageHeader.jsx";
import { formatPhoneDisplay } from "@/shared/utils/formatPhone.js";
import { getClients } from "../../services/clientsService.js";
import { ClientDrawer } from "./components/ClientDrawer.jsx";
import { ClientViewDrawer } from "./components/ClientViewDrawer.jsx";

const SEARCH_FIELDS = ["clientName", "clientCode", "contactPerson", "phone"];
const NOUN = { one: "client", many: "clients" };

const COLUMNS = [
  {
    header: "Contact",
    render: (client) =>
      client.contactPerson || client.phone ? (
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-800">{client.contactPerson || "—"}</p>
          {client.phone && <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">{formatPhoneDisplay(client.phone)}</p>}
        </div>
      ) : null,
  },
  {
    header: "Zone radius",
    render: (client) => <span className="font-semibold tabular-nums">{client.zoneKm} km</span>,
  },
];

export function ClientsPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [total, setTotal] = useState();
  // Kept while the panel slides closed, so its content doesn't vanish mid-animation.
  const [viewing, setViewing] = useState({ open: false, client: null });
  const closeAdd = useCallback(() => setAdding(false), []);
  const closeView = useCallback(() => setViewing((current) => ({ ...current, open: false })), []);

  const clientPath = (client) => `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(client._id)}/factories`;
  const primary = (client) => ({
    title: client.clientName,
    code: client.clientCode,
    href: clientPath(client),
    state: { clientName: client.clientName },
  });

  return (
    <section className="mx-auto max-w-7xl">
      <PageHeader title="Clients" description="Customer organisations and their delivery zones" count={total} />
      <DataList
        swrKey={(page, limit) => ["clients", companyId, page, limit]}
        fetchPage={(page, limit) => getClients(companyId, { page, limit })}
        itemsKey="clients"
        searchFields={SEARCH_FIELDS}
        searchPlaceholder="Search clients by name, code, contact, or phone..."
        noun={NOUN}
        icon={Handshake}
        emptyDescription="Add a client to start managing its factories, dealers and delivery zones."
        onAdd={() => setAdding(true)}
        onTotal={setTotal}
        primary={primary}
        columns={COLUMNS}
        sortable
        onOpen={(client) => navigate(clientPath(client), { state: { clientName: client.clientName } })}
        action={(client) => (
          <button type="button" onClick={() => setViewing({ open: true, client })} className={listButton.view} aria-label={`View ${client.clientName}`}>
            <Eye className="size-3.5" />
            View
          </button>
        )}
      />
      <ClientDrawer open={adding} onClose={closeAdd} />
      <ClientViewDrawer open={viewing.open} client={viewing.client} onClose={closeView} />
    </section>
  );
}
