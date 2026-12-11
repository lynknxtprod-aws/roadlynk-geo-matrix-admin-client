import { useState } from "react";
import useSWR from "swr";
import { Eye, FileText } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getClients } from "@/features/clients";
import { DataList } from "@/shared/components/common/DataList.jsx";
import { listButton } from "@/shared/components/common/ListStates.jsx";
import { PageHeader } from "@/shared/components/common/PageHeader.jsx";
import { SearchableSelect } from "@/shared/components/common/SearchableSelect.jsx";
import { getDcs } from "./dcs.api.js";
import { DC_STATUS_LABELS } from "./dcs.domain.js";

const SEARCH_FIELDS = [
  "dcNumber",
  (dc) => dc.client?.clientName,
  (dc) => dc.factory?.factoryName,
  (dc) => dc.dealer?.dealerName,
  (dc) => dc.truck?.truckNumber,
  (dc) => dc.driver?.driverName,
];
const NOUN = { one: "delivery challan", many: "delivery challans" };
const STATUS_TONE = { voided: "bg-slate-100 text-slate-500", voiding: "bg-amber-50 text-amber-700", active: "bg-emerald-50 text-emerald-700" };

const COLUMNS = [
  {
    header: "Route",
    render: (dc) => (
      <span className="block truncate">
        {dc.factory?.factoryName || "—"} <span className="text-slate-400">→</span> {dc.dealer?.dealerName || "—"}
      </span>
    ),
  },
  {
    header: "Load",
    render: (dc) => (
      <span className="whitespace-nowrap tabular-nums">
        {Number(dc.tonnage).toLocaleString()} MT · {Number(dc.bags).toLocaleString()} bags
      </span>
    ),
  },
  { header: "Truck", render: (dc) => dc.truck?.truckNumber && <span className="font-mono text-[13px]">{dc.truck.truckNumber}</span> },
  {
    header: "Status",
    render: (dc) => (
      <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${STATUS_TONE[dc.status] ?? STATUS_TONE.active}`}>
        {DC_STATUS_LABELS[dc.status] || dc.status}
      </span>
    ),
  },
];

/** Every client of the company, for the filter (the API pages at 100). */
async function getAllClients(companyId) {
  const first = await getClients(companyId, { page: 1, limit: 100 });
  const clients = [...first.clients];
  for (let page = 2; page <= (first.pagination?.totalPages || 1); page += 1) {
    clients.push(...(await getClients(companyId, { page, limit: 100 })).clients);
  }
  return clients;
}

export function DcsPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const [clientId, setClientId] = useState("");
  const [total, setTotal] = useState();
  const { data: clients = [] } = useSWR(["dc-client-filter", companyId], () => getAllClients(companyId));
  const base = `/companies/${encodeURIComponent(companyId)}/dc`;
  const dcPath = (dc) => `${base}/${encodeURIComponent(dc._id)}`;

  return (
    <section className="mx-auto max-w-7xl">
      <PageHeader title="Delivery challans" description="Delivery challans for company dispatches" count={total} />
      <DataList
        swrKey={(page, limit) => ["dcs", companyId, page, limit, clientId]}
        fetchPage={(page, limit) => getDcs(companyId, { page, limit, clientId: clientId || undefined })}
        itemsKey="dcs"
        searchFields={SEARCH_FIELDS}
        searchPlaceholder="Search DC, route, truck or driver..."
        noun={NOUN}
        icon={FileText}
        emptyDescription="Create a DC before dispatching a truck."
        onAdd={() => navigate(`${base}/new`)}
        addLabel="Create DC"
        onTotal={setTotal}
        resetKey={clientId}
        toolbar={
          <div className="w-full lg:w-64">
            <SearchableSelect
              value={clientId}
              onChange={setClientId}
              placeholder="All clients"
              searchPlaceholder="Find client…"
              options={clients.map((client) => ({ value: client._id, label: `${client.clientName}${client.clientCode ? ` (${client.clientCode})` : ""}` }))}
            />
          </div>
        }
        primary={(dc) => ({ title: dc.dcNumber, href: dcPath(dc), subtitle: dc.client?.clientName })}
        columns={COLUMNS}
        onOpen={(dc) => navigate(dcPath(dc))}
        action={(dc) => (
          <Link to={dcPath(dc)} className={listButton.view} aria-label={`View ${dc.dcNumber}`}>
            <Eye className="size-3.5" />
            View
          </Link>
        )}
      />
    </section>
  );
}
