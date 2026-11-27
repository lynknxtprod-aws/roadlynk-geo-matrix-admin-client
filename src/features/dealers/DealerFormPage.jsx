import { useEffect, useMemo, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { ArrowLeft, LocateFixed } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { createDealer, getDealer, updateDealer } from "./dealers.api.js";
import {
  EMPTY_DEALER_FORM,
  dealerApiErrors,
  dealerToForm,
  toCreateDealerBody,
  toUpdateDealerBody,
  validateDealerForm,
} from "./dealers.domain.js";
import { getClient } from "../clients/clients.api.js";
import { ApiError } from "../../lib/api/http.js";
import { Button } from "../../components/ui/Button.jsx";
import { useToast } from "../../components/ui/Toast.jsx";

function Field({ label, name, value, onChange, onBlur, error, hint, className = "", mono = false, ...inputProps }) {
  const id = `dealer-${name}`;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <input
        id={id}
        name={name}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        aria-invalid={Boolean(error)}
        aria-describedby={[error ? errorId : "", hint ? hintId : ""].filter(Boolean).join(" ") || undefined}
        className={`h-10 w-full rounded-lg border bg-background px-3 text-sm shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-accent focus:ring-2 focus:ring-accent/20 ${error ? "border-destructive" : "border-input"} ${mono ? "font-mono" : ""}`}
        {...inputProps}
      />
      <div className="mt-1 min-h-4">
        {error ? <p id={errorId} className="text-xs text-destructive">{error}</p> : hint ? <p id={hintId} className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

function FormSkeleton() {
  return <div className="mx-auto max-w-3xl space-y-4" aria-busy="true"><div className="h-10 w-56 animate-pulse rounded bg-secondary" /><div className="h-[32rem] animate-pulse rounded-xl bg-secondary" /></div>;
}

export function DealerFormPage({ editing = false }) {
  const { companyId, clientId, dealerId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();
  const formRef = useRef(null);
  const initializedDealerId = useRef(null);

  const basePath = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/dealers`;
  const clientNameFromState = location.state?.clientName;

  const { data: dealer, error: loadError, isLoading, mutate: mutateDealer } = useSWR(
    editing && companyId && clientId && dealerId ? ["dealer", companyId, clientId, dealerId] : null,
    ([, company, client, id]) => getDealer(company, client, id),
    { revalidateOnFocus: false },
  );
  const { data: client } = useSWR(
    ["client", companyId, clientId],
    ([, company, id]) => getClient(company, id),
  );

  const [values, setValues] = useState(EMPTY_DEALER_FORM);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [geo, setGeo] = useState({ busy: false, error: "" });
  const clientName = client?.clientName || clientNameFromState;

  useEffect(() => {
    if (editing && dealer && initializedDealerId.current !== dealer._id) {
      setValues(dealerToForm(dealer));
      initializedDealerId.current = dealer._id;
    }
  }, [editing, dealer]);

  const clientErrors = useMemo(() => validateDealerForm(values), [values]);
  const errorFor = (key) => serverErrors[key] || ((submitted || touched[key]) ? clientErrors[key] : "") || "";

  const updateValues = (patch) => {
    setValues((current) => ({ ...current, ...patch, mode: "both" }));
    setServerErrors((current) => {
      const next = { ...current, location: "" };
      Object.keys(patch).forEach((key) => { next[key] = ""; });
      return next;
    });
    setFormError("");
    setNotice("");
  };

  const focusFirstError = () => {
    window.requestAnimationFrame(() => {
      const element = formRef.current?.querySelector('[aria-invalid="true"], [data-location-error]');
      element?.focus();
      element?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeo({ busy: false, error: "This browser can't share its location." });
      return;
    }
    setGeo({ busy: true, error: "" });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateValues({ lat: position.coords.latitude.toFixed(6), lng: position.coords.longitude.toFixed(6) });
        setTouched((current) => ({ ...current, lat: true, lng: true }));
        setGeo({ busy: false, error: "" });
      },
      (error) => setGeo({ busy: false, error: error.code === 1 ? "Location access was blocked. Allow it in your browser, or enter coordinates manually." : "Couldn't get your location. Enter coordinates manually." }),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    setFormError("");
    setNotice("");

    if (Object.keys(clientErrors).length) {
      focusFirstError();
      return;
    }

    const payload = editing ? toUpdateDealerBody(dealer, values) : toCreateDealerBody(values);
    if (editing && !Object.keys(payload).length) {
      setNotice("Nothing has changed, so there is nothing to save.");
      return;
    }

    setBusy(true);
    try {
      const saved = editing
        ? await updateDealer(companyId, clientId, dealerId, payload)
        : await createDealer(companyId, clientId, payload);

      await mutateCache((key) => Array.isArray(key) && key[0] === "dealers" && key[1] === companyId && key[2] === clientId, undefined, { revalidate: true });
      if (editing) await mutateDealer(saved, { revalidate: false });

      toast.success(editing ? "Dealer updated" : "Dealer created");
      navigate(editing ? `${basePath}/${encodeURIComponent(dealerId)}` : basePath, { state: { clientName } });
    } catch (error) {
      const normalized = error instanceof ApiError ? error : new ApiError(error?.message || "Unable to save dealer.");
      const mapped = dealerApiErrors(normalized);
      setServerErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
      setBusy(false);
      focusFirstError();
    }
  };

  if (editing && isLoading) return <FormSkeleton />;
  if (editing && loadError) {
    return <div className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-8 text-center"><p className="font-medium">Couldn't load dealer details</p><p className="mt-2 text-sm text-destructive">{loadError.message}</p><Button variant="secondary" className="mt-4" onClick={() => mutateDealer()}>Try again</Button></div>;
  }
  if (editing && dealer === null) {
    return <div className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-8 text-center"><p className="font-medium">Dealer not found</p><Link to={basePath} state={{ clientName }} className="mt-4 inline-block text-sm font-medium text-accent hover:underline">Back to dealers</Link></div>;
  }

  const field = (key, label, options = {}) => (
    <Field
      key={key}
      name={key}
      label={label}
      value={values[key]}
      onChange={(event) => updateValues({ [key]: options.uppercase ? event.target.value.toUpperCase() : options.digitsOnly ? event.target.value.replace(/\D/g, "").slice(0, 6) : event.target.value })}
      onBlur={() => setTouched((current) => ({ ...current, [key]: true }))}
      error={errorFor(key)}
      hint={options.hint}
      placeholder={options.placeholder}
      type={options.type || "text"}
      inputMode={options.inputMode}
      autoComplete={options.autoComplete || "off"}
      autoFocus={options.autoFocus}
      mono={options.mono}
      className={options.className || ""}
    />
  );

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4 border-b border-border pb-4">
        <Link to={editing ? `${basePath}/${dealerId}` : basePath} state={{ clientName }} aria-label="Back to dealers" className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-input bg-background shadow-sm hover:bg-secondary">
          <ArrowLeft className="size-4" />
        </Link>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight">{editing ? "Edit dealer" : "Add dealer"}</h1>
          <p className="mt-1 truncate text-sm text-muted-foreground">{editing ? dealer?.dealerName : clientName ? `Register a dealer for ${clientName}.` : "Register a dealer for this client."}</p>
        </div>
      </div>

      <div className="space-y-8 rounded-xl border border-border/70 bg-card px-4 py-6 shadow-card sm:px-6">
        {/* Dealer information */}
        <section className="space-y-4">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">Dealer information</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {field("dealerName", "Dealer name", { autoComplete: "organization", autoFocus: !editing, className: "sm:col-span-2" })}
            {field("dealerCode", "Dealer code", { mono: true, hint: "2–20 letters, numbers or hyphens.", className: "sm:col-span-2", uppercase: true })}
            {field("contactPerson", "Contact person", { autoComplete: "name" })}
            {field("phone", "Mobile number", { inputMode: "tel", hint: "10-digit Indian mobile number.", placeholder: "9876543210" })}
          </div>
        </section>

        {/* Location */}
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">Dealer location</h2>
            <p className="mt-1 text-xs text-muted-foreground">Provide the complete address and GPS coordinates for this dealer.</p>
          </div>

          {serverErrors.location && <p data-location-error tabIndex={-1} role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{serverErrors.location}</p>}

          <div className="grid gap-3 sm:grid-cols-2">
            {field("fullAddress", "Full address", { className: "sm:col-span-2" })}
            {field("city", "City", {})}
            {field("district", "District", {})}
            {field("state", "State", {})}
            {field("pincode", "PIN code", { inputMode: "numeric", mono: true, hint: "Enter a valid 6-digit Indian PIN code.", digitsOnly: true })}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">GPS coordinates</p>
              <Button type="button" variant="secondary" onClick={useMyLocation} loading={geo.busy}><LocateFixed />Use my location</Button>
            </div>
            {geo.error && <p className="text-xs text-destructive">{geo.error}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {field("lat", "Latitude", { inputMode: "decimal", mono: true, placeholder: "11.664300" })}
              {field("lng", "Longitude", { inputMode: "decimal", mono: true, placeholder: "78.146000" })}
            </div>
            <p className="text-xs text-muted-foreground">The coordinates mark the centre of the dealer's automatically generated circular zone.</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border border-blue-500/25 bg-blue-500/5 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-500/10 text-blue-700"><LocateFixed className="size-4" /></span>
              <div className="min-w-0">
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-blue-700">Inherited client zone</p>
                <p className="mt-0.5 truncate text-sm font-semibold">{client?.clientName || "Parent client"}</p>
              </div>
            </div>
            <p className="text-sm font-semibold tabular-nums text-blue-700">{client?.zoneKm != null ? `${client.zoneKm} km radius` : "Radius not set"}</p>
          </div>
        </section>

        {notice && <p role="status" className="rounded-md border border-border bg-secondary/50 px-3 py-2 text-sm text-muted-foreground">{notice}</p>}
        {formError && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">{formError}</div>}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-5">
          <Button type="button" variant="secondary" onClick={() => navigate(editing ? `${basePath}/${encodeURIComponent(dealerId)}` : basePath, { state: { clientName } })}>Cancel</Button>
          <Button type="submit" loading={busy}>{editing ? "Save changes" : "Create dealer"}</Button>
        </div>
      </div>
    </form>
  );
}
