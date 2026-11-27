import { useState } from "react";
import useSWR from "swr";
import { ArrowLeft, ArrowRight, FileText, Plus, RefreshCw, Search } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "../../components/ui/Button.jsx";
import { SearchableSelect } from "../../components/ui/SearchableSelect.jsx";
import { getClients } from "../clients/clients.api.js";
import { getDcs, DC_PAGE_SIZE } from "./dcs.api.js";
import { DC_STATUS_LABELS } from "./dcs.domain.js";

const companyPath = (id) => `/companies/${encodeURIComponent(id)}`;

function DcRow({ dc, companyId }) {
  const statusTone = dc.status === "voided" ? "bg-secondary text-muted-foreground" : dc.status === "voiding" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700";
  return <Link to={`${companyPath(companyId)}/dc/${encodeURIComponent(dc._id)}`} className="group grid gap-4 rounded-xl border border-border/70 bg-card p-4 shadow-sm transition hover:border-accent/40 hover:shadow-card sm:grid-cols-[minmax(10rem,1fr)_minmax(10rem,1fr)_minmax(10rem,1fr)_auto] sm:items-center sm:px-5">
    <div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent"><FileText className="size-5" /></span><div className="min-w-0"><p className="truncate font-display text-sm font-semibold group-hover:text-accent">{dc.dcNumber}</p><p className="mt-1 text-xs text-muted-foreground">{dc.client?.clientName || "—"}</p></div></div>
    <div className="min-w-0"><p className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">Route</p><p className="mt-1 truncate text-sm font-medium">{dc.factory?.factoryName || "—"} <span className="text-muted-foreground">→</span> {dc.dealer?.dealerName || "—"}</p></div>
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span>{Number(dc.tonnage).toLocaleString()} MT</span><span>{Number(dc.bags).toLocaleString()} bags</span><span>{dc.truck?.truckNumber || "No truck"}</span></div>
    <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone}`}>{DC_STATUS_LABELS[dc.status] || dc.status}</span>
  </Link>;
}

export function DcsPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [clientId, setClientId] = useState("");
  const [search, setSearch] = useState("");
  const { data: clientsData } = useSWR(["dc-client-filter", companyId], async ([, id]) => {
    const first = await getClients(id, { page: 1, limit: 100 });
    const clients = [...first.clients];
    for (let current = 2; current <= (first.pagination?.totalPages || 1); current += 1) {
      const next = await getClients(id, { page: current, limit: 100 });
      clients.push(...next.clients);
    }
    return { clients };
  });
  const { data, error, isLoading, mutate } = useSWR(["dcs", companyId, page, clientId], ([, id, currentPage, client]) => getDcs(id, { page: currentPage, limit: DC_PAGE_SIZE, clientId: client || undefined }));
  const dcs = data?.dcs || [];
  const pagination = data?.pagination;
  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 0;
  const query = search.trim().toLowerCase();
  const filtered = query ? dcs.filter((dc) => [dc.dcNumber, dc.client?.clientName, dc.factory?.factoryName, dc.dealer?.dealerName, dc.truck?.truckNumber, dc.driver?.driverName].some((value) => String(value || "").toLowerCase().includes(query))) : dcs;

  return <section className="mx-auto max-w-6xl">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><Link to={companyPath(companyId)} className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent"><ArrowLeft className="size-3.5" />Company workspace</Link><h1 className="font-display text-2xl font-semibold tracking-tight">Delivery challans</h1><p className="mt-1 text-sm text-muted-foreground">Create and manage delivery challans for company dispatches.</p></div><Button onClick={() => navigate(`${companyPath(companyId)}/dc/new`)}><Plus />Create DC</Button></div>
    <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_16rem]"><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} type="search" placeholder="Search DC, client, route, truck or driver" className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/15" /></div><SearchableSelect value={clientId} onChange={(value) => { setClientId(value); setPage(1); }} placeholder="All clients" searchPlaceholder="Find client…" options={(clientsData?.clients || []).map((client) => ({ value: client._id, label: `${client.clientName}${client.clientCode ? ` (${client.clientCode})` : ""}` }))} /></div>
    {!isLoading && !error && <div className="mb-3 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span>Showing <strong className="text-foreground">{total ? (page - 1) * DC_PAGE_SIZE + 1 : 0}–{Math.min(page * DC_PAGE_SIZE, total)}</strong> of <strong className="text-foreground">{total}</strong> DCs{query ? ` · ${filtered.length} match this page` : ""}</span><span>Page {page} of {totalPages || 1}</span></div>}
    {isLoading ? <div className="space-y-3" aria-busy="true">{[0,1,2].map((n) => <div key={n} className="h-24 animate-pulse rounded-xl bg-secondary" />)}</div> : error ? <div className="rounded-xl border border-border bg-card px-6 py-16 text-center"><p className="font-medium">Couldn't load delivery challans</p><p className="mx-auto mt-2 max-w-md text-sm text-destructive">{error.message}</p><Button variant="secondary" className="mt-4" onClick={() => mutate()}><RefreshCw />Try again</Button></div> : filtered.length === 0 ? <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card"><FileText className="mx-auto size-8 text-muted-foreground/50" /><p className="mt-3 text-sm font-medium">{query ? "No DCs match your search" : total ? "No DCs on this page" : "No delivery challans yet"}</p><p className="mt-1 text-sm text-muted-foreground">{query ? "Try another search term." : "Create a DC before dispatching a truck."}</p>{!query && total === 0 && <Button className="mt-4" onClick={() => navigate(`${companyPath(companyId)}/dc/new`)}><Plus />Create first DC</Button>}</div> : <><div className="grid gap-3">{filtered.map((dc) => <DcRow key={dc._id} dc={dc} companyId={companyId} />)}</div><div className="mt-5 flex items-center justify-between"><Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ArrowLeft />Previous</Button><Button variant="secondary" disabled={!totalPages || page >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>Next<ArrowRight /></Button></div></>}
  </section>;
}
