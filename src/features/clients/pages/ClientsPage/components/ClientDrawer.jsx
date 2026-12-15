import { useEffect, useMemo, useRef, useState } from "react";
import { useScope } from "@/app/navigation.jsx";
import { useSWRConfig } from "swr";
import { Hash, Handshake, LoaderCircle, LocateFixed, Mail, MapPin, Phone, Radius, UserRound } from "lucide-react";
import { ApiError } from "@/shared/api/http.js";
import { useToast } from "@/shared/components/common/Toast.jsx";
import { SideDrawer, drawerButton } from "@/shared/components/common/SideDrawer.jsx";
import { FormField, SegmentedControl } from "@/shared/components/common/FormField.jsx";
import { createClient } from "../../../services/clientsService.js";
import {
  clientApiErrors,
  EMPTY_CLIENT_FORM,
  hasAddress,
  hasCoordinates,
  toCreateClientBody,
  validateClientForm,
} from "../../../clients.domain.js";

const LOCATION_MODES = [
  ["address", "Address"],
  ["coordinates", "Coordinates"],
  ["both", "Both"],
];

const Field = (props) => <FormField idPrefix="client" {...props} />;

/** Slide-over form for adding a client to the current company. */
export function ClientDrawer({ open, onClose }) {
  const { companyId } = useScope();
  const toast = useToast();
  const { mutate } = useSWRConfig();
  const formRef = useRef(null);
  const [values, setValues] = useState(EMPTY_CLIENT_FORM);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [geo, setGeo] = useState({ busy: false, error: "" });

  // Fresh form each time the drawer opens.
  useEffect(() => {
    if (!open) return undefined;
    setValues(EMPTY_CLIENT_FORM);
    setTouched({});
    setSubmitted(false);
    setServerErrors({});
    setFormError("");
    setBusy(false);
    setGeo({ busy: false, error: "" });
    const focus = setTimeout(() => formRef.current?.querySelector("input")?.focus(), 280);
    return () => clearTimeout(focus);
  }, [open]);

  const clientErrors = useMemo(() => validateClientForm(values), [values]);
  const errorFor = (key) => serverErrors[key] || ((submitted || touched[key]) && clientErrors[key]) || "";

  const update = (patch) => {
    setValues((current) => ({ ...current, ...patch }));
    setServerErrors((current) => {
      const next = { ...current, location: "" };
      Object.keys(patch).forEach((key) => {
        next[key] = "";
      });
      return next;
    });
    setFormError("");
  };

  const bind = (key) => ({
    value: values[key],
    onChange: (event) => update({ [key]: event.target.value }),
    onBlur: () => setTouched((current) => ({ ...current, [key]: true })),
    error: errorFor(key),
  });

  const focusFirstError = () =>
    requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"], [data-location-error]')?.focus());

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeo({ busy: false, error: "This browser can't share its location." });
      return;
    }
    setGeo({ busy: true, error: "" });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        update({ lat: position.coords.latitude.toFixed(6), lng: position.coords.longitude.toFixed(6) });
        setGeo({ busy: false, error: "" });
      },
      (error) =>
        setGeo({
          busy: false,
          error: error.code === 1 ? "Location access was blocked. Enter coordinates manually." : "Couldn't get your location.",
        }),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    setFormError("");
    if (Object.keys(clientErrors).length) {
      focusFirstError();
      return;
    }

    setBusy(true);
    try {
      const body = toCreateClientBody(values);
      await createClient(companyId, body);
      // Refresh this company's client lists (every page and page size).
      await mutate((key) => Array.isArray(key) && key[0] === "clients" && key[1] === companyId);
      toast.success(`Added ${body.clientName} (${body.clientCode})`);
      setBusy(false);
      onClose();
    } catch (error) {
      const normalized = error instanceof ApiError ? error : new ApiError(error?.message || "Unable to save client.");
      const mapped = clientApiErrors(normalized);
      setServerErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
      setBusy(false);
      focusFirstError();
    }
  };

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      closeDisabled={busy}
      eyebrow="Client registry"
      title="Add Client"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={drawerButton.secondary}>
            Cancel
          </button>
          <button type="submit" form="client-drawer-form" disabled={busy} className={drawerButton.primary}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Save Client
          </button>
        </>
      }
    >
      <form id="client-drawer-form" ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5 p-6">
        <Field name="clientName" label="Client name" icon={Handshake} autoComplete="organization" {...bind("clientName")} />
        <Field
          name="clientCode"
          label="Client code"
          icon={Hash}
          mono
          maxLength={12}
          hint="2–12 letters, numbers or hyphens. Unique within this company."
          {...bind("clientCode")}
          onChange={(event) => update({ clientCode: event.target.value.toUpperCase() })}
        />
        <Field
          name="zoneKm"
          label="Zone radius (km)"
          icon={Radius}
          mono
          type="number"
          inputMode="decimal"
          min="0.1"
          max="50"
          step="0.1"
          hint="Between 0.1 and 50 km."
          {...bind("zoneKm")}
        />

        {/* Optional contact details */}
        <div className="space-y-5 border-t border-slate-100 pt-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Contact (optional)</p>
          <Field name="contactPerson" label="Contact person" icon={UserRound} required={false} autoComplete="name" {...bind("contactPerson")} />
          <Field
            name="phone"
            label="Phone number"
            icon={Phone}
            mono
            required={false}
            type="tel"
            inputMode="tel"
            hint="10-digit Indian mobile number; +91 is optional."
            autoComplete="tel"
            {...bind("phone")}
          />
          <Field name="email" label="Email address" icon={Mail} required={false} type="email" inputMode="email" autoComplete="email" {...bind("email")} />
        </div>

        {/* Head office */}
        <div className="space-y-3 border-t border-slate-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
              <MapPin className="size-3.5 text-slate-400" />
              Head office <span className="text-red-600">*</span>
            </p>
            <SegmentedControl
              label="Head office location type"
              value={values.locationMode}
              onChange={(locationMode) => update({ locationMode })}
              options={LOCATION_MODES}
            />
          </div>

          {serverErrors.location && (
            <p data-location-error tabIndex={-1} role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {serverErrors.location}
            </p>
          )}

          {hasAddress(values.locationMode) && (
            <div className="space-y-3">
              <Field name="fullAddress" label="Full address" autoComplete="street-address" {...bind("fullAddress")} />
              <div className="grid grid-cols-2 gap-3">
                <Field name="city" label="City" required={false} autoComplete="address-level2" {...bind("city")} />
                <Field name="district" label="District" required={false} {...bind("district")} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field name="state" label="State" required={false} autoComplete="address-level1" {...bind("state")} />
                <Field name="pincode" label="PIN code" mono inputMode="numeric" maxLength={6} autoComplete="postal-code" {...bind("pincode")} />
              </div>
            </div>
          )}

          {hasCoordinates(values.locationMode) && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field name="lat" label="Latitude" mono type="number" inputMode="decimal" {...bind("lat")} />
                <Field name="lng" label="Longitude" mono type="number" inputMode="decimal" {...bind("lng")} />
              </div>
              <button
                type="button"
                onClick={useMyLocation}
                disabled={geo.busy}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                {geo.busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <LocateFixed className="size-3.5" />}
                Use my current location
              </button>
              {geo.error && <p role="alert" className="text-[11px] text-amber-700">{geo.error}</p>}
            </div>
          )}
        </div>

        {formError && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
            {formError}
          </p>
        )}
      </form>
    </SideDrawer>
  );
}
