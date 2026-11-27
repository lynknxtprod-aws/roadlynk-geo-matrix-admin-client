import { useEffect, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { ArrowLeft, FileText, Factory, MapPin, Store, Truck, UserRound, Weight, Pencil, Ban, RefreshCw, X } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "../../components/ui/Button.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { getDc, updateDc, voidDc } from "./dcs.api.js";
import { DC_STATUS_LABELS, dcApiErrorMessage, tonnageToBags } from "./dcs.domain.js";

const companyPath = (id) => `/companies/${encodeURIComponent(id)}`;
const inputClass = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/15";

function InfoItem({ icon: Icon, label, value, secondary }) {
  return <div className="flex min-w-0 gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground"><Icon className="size-4" /></span><div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 break-words text-sm font-medium">{value || "—"}</p>{secondary && <p className="mt-0.5 text-xs text-muted-foreground">{secondary}</p>}</div></div>;
}

export function DcOverviewPage() {
  const { companyId, dcId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();
  const [editing, setEditing] = useState(false);
  const [tonnage, setTonnage] = useState("");
  const [bags, setBags] = useState("");
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const { data: dc, error, isLoading, mutate } = useSWR(["dc", companyId, dcId], ([, company, id]) => getDc(company, id));

  useEffect(() => { if (dc) { setTonnage(String(dc.tonnage ?? "")); setBags(String(dc.bags ?? "")); } }, [dc]);
  const active = dc?.status === "active";
  const submitUpdate = async (event) => {
    event.preventDefault();
    if (busy) return;
    const tonnageValue = Number(tonnage);
    const bagsValue = Number(bags);
    if (!/^(?:\d+)(?:\.\d{1,3})?$/.test(tonnage.trim()) || !Number.isFinite(tonnageValue) || tonnageValue < 0.001 || tonnageValue > 100) return setFormError("Tonnage must be from 0.001 to 100 MT, with at most 3 decimal places.");
    if (!/^\d+$/.test(bags.trim()) || !Number.isInteger(bagsValue) || bagsValue < 1 || bagsValue > 5000) return setFormError("Bags must be a whole number from 1 to 5,000.");
    setBusy(true); setFormError("");
    try {
      const updated = await updateDc(companyId, dcId, { tonnage: tonnageValue, bags: bagsValue });
      await mutate(updated, { revalidate: false });
      await mutateCache((key) => Array.isArray(key) && key[0] === "dcs" && key[1] === companyId, undefined, { revalidate: true });
      setEditing(false); toast.success("DC quantities updated");
    } catch (requestError) { setFormError(dcApiErrorMessage(requestError)); }
    finally { setBusy(false); }
  };
  const submitVoid = async (event) => {
    event.preventDefault();
    if (busy) return;
    const reason = voidReason.trim();
    if (!reason) return setFormError("Enter a reason for voiding this DC.");
    if (reason.length > 500) return setFormError("The void reason must be 500 characters or fewer.");
    setBusy(true); setFormError("");
    try {
      const updated = await voidDc(companyId, dcId, reason);
      await mutate(updated, { revalidate: false });
      await mutateCache((key) => Array.isArray(key) && key[0] === "dcs" && key[1] === companyId, undefined, { revalidate: true });
      setVoidOpen(false); setVoidReason(""); toast.success("DC voided successfully");
    } catch (requestError) { setFormError(dcApiErrorMessage(requestError)); }
    finally { setBusy(false); }
  };

  if (isLoading) return <div className="mx-auto max-w-5xl space-y-4" aria-busy="true"><div className="h-16 animate-pulse rounded-xl bg-secondary" /><div className="h-80 animate-pulse rounded-xl bg-secondary" /></div>;
  if (error || !dc) return <div className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-8 text-center"><p className="font-medium">Couldn't load delivery challan</p><p className="mt-2 text-sm text-destructive">{error?.message || "DC not found."}</p><div className="mt-4 flex justify-center gap-2"><Button variant="secondary" onClick={() => mutate()}><RefreshCw />Try again</Button><Button onClick={() => navigate(`${companyPath(companyId)}/dc`)}>Back to DCs</Button></div></div>;

  return <section className="mx-auto max-w-5xl space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><Link to={`${companyPath(companyId)}/dc`} className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent"><ArrowLeft className="size-3.5" />Delivery challans</Link><div className="flex flex-wrap items-center gap-3"><h1 className="font-display text-2xl font-semibold tracking-tight">{dc.dcNumber}</h1><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${dc.status === "voided" ? "bg-secondary text-muted-foreground" : dc.status === "voiding" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{DC_STATUS_LABELS[dc.status] || dc.status}</span></div><p className="mt-1 text-sm text-muted-foreground">Delivery challan details and dispatch references.</p></div><div className="flex gap-2">{active && <><Button variant="secondary" onClick={() => { setEditing((value) => !value); setFormError(""); }}><Pencil />{editing ? "Cancel edit" : "Edit quantities"}</Button><Button variant="secondary" className="text-destructive hover:text-destructive" onClick={() => { setVoidOpen(true); setFormError(""); }}><Ban />Void DC</Button></>}</div></div>
    <div className="rounded-xl border border-border/70 bg-card p-5 shadow-card sm:p-6"><div className="mb-5 flex items-center gap-2"><FileText className="size-4 text-accent" /><h2 className="font-display text-sm font-semibold uppercase tracking-[0.15em]">Dispatch summary</h2></div><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><InfoItem icon={Store} label="Client" value={dc.client?.clientName} secondary={dc.client?.clientCode} /><InfoItem icon={Factory} label="Factory" value={dc.factory?.factoryName} secondary={dc.factory?.factoryCode} /><InfoItem icon={MapPin} label="Dealer" value={dc.dealer?.dealerName} secondary={dc.dealer?.dealerCode} /><InfoItem icon={Truck} label="Truck" value={dc.truck?.truckNumber} secondary={dc.truck?.truckProvider ? String(dc.truck.truckProvider).replaceAll("_", " ") : dc.truck?.truckId} /><InfoItem icon={UserRound} label="Driver" value={dc.driver?.driverName} secondary={dc.driver?.mobileNumber} /><InfoItem icon={Weight} label="Load" value={`${Number(dc.tonnage).toLocaleString()} MT · ${Number(dc.bags).toLocaleString()} bags`} /></div>
      <div className="mt-6 grid gap-3 rounded-lg border border-border bg-secondary/30 p-4 sm:grid-cols-2"><div><p className="text-xs text-muted-foreground">SAP distance</p><p className="mt-1 font-display text-lg font-semibold tabular-nums">{Number(dc.distance?.sapKm ?? 0).toLocaleString()} km</p></div><div><p className="text-xs text-muted-foreground">Configured road distance</p><p className="mt-1 font-display text-lg font-semibold tabular-nums">{Number(dc.distance?.routeKm ?? 0).toLocaleString()} km</p>{dc.distance?.via && <p className="mt-1 text-xs text-muted-foreground">{dc.distance.via}</p>}</div></div>
      {dc.tripId && <p className="mt-4 break-all text-xs text-muted-foreground">Attached trip ID: <span className="font-mono">{String(dc.tripId)}</span></p>}
    </div>
    {editing && active && <form onSubmit={submitUpdate} className="rounded-xl border border-border/70 bg-card p-5 shadow-card sm:p-6"><h2 className="font-display text-sm font-semibold uppercase tracking-[0.15em]">Edit load quantities</h2><p className="mt-1 text-xs text-muted-foreground">Truck, driver, client, factory and dealer references are immutable after creation.</p><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Tonnage (MT)<input className={`${inputClass} mt-1`} type="number" min="0.001" max="100" step="0.001" value={tonnage} onChange={(event) => { const value = event.target.value; setTonnage(value); setBags(tonnageToBags(value)); setFormError(""); }} required /></label><label className="text-sm font-medium">Bags<input className={`${inputClass} mt-1`} type="number" min="1" max="5000" step="1" value={bags} readOnly required /><span className="mt-1 block text-xs font-normal text-muted-foreground">Calculated automatically at 20 bags per MT</span></label></div>{formError && !voidOpen && <p role="alert" className="mt-3 text-sm text-destructive">{formError}</p>}<div className="mt-5 flex justify-end"><Button type="submit" loading={busy}>Save quantities</Button></div></form>}
    {dc.status === "voided" && <div className="rounded-xl border border-border bg-secondary/30 p-5"><p className="text-sm font-semibold">This DC has been voided.</p><p className="mt-1 text-sm text-muted-foreground">Reason: {dc.voidReason || "No reason recorded"}</p>{dc.voidedAt && <p className="mt-1 text-xs text-muted-foreground">Voided at: {new Date(dc.voidedAt).toLocaleString()}</p>}</div>}
    {dc.status === "voiding" && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">This DC is currently being voided. Editing and further void actions are disabled.</div>}
    {voidOpen && <div className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/40 p-4" role="presentation"><form onSubmit={submitVoid} className="w-full max-w-lg rounded-xl border border-border bg-card p-5 shadow-lift" role="dialog" aria-modal="true" aria-labelledby="void-dc-title"><div className="flex items-start justify-between gap-3"><div><h2 id="void-dc-title" className="font-display text-lg font-semibold">Void {dc.dcNumber}?</h2><p className="mt-1 text-sm text-muted-foreground">This action cannot be reversed. The backend checks the DC's trip state before voiding.</p></div><button type="button" onClick={() => setVoidOpen(false)} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-secondary"><X className="size-4" /></button></div><label className="mt-5 block text-sm font-medium">Reason for voiding<textarea className="mt-1 min-h-24 w-full resize-y rounded-lg border border-input bg-background p-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/15" maxLength={500} value={voidReason} onChange={(event) => { setVoidReason(event.target.value); setFormError(""); }} placeholder="Enter the reason (max 500 characters)" required /></label><div className="mt-1 text-right text-xs text-muted-foreground">{voidReason.length}/500</div>{formError && <p role="alert" className="mt-3 text-sm text-destructive">{formError}</p>}<div className="mt-5 flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setVoidOpen(false)}>Cancel</Button><Button type="submit" loading={busy} className="bg-destructive text-white hover:brightness-110">Confirm void</Button></div></form></div>}
  </section>;
}
