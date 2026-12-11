import { useEffect, useMemo, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { Building2, Hash, LoaderCircle, LocateFixed, Mail, MapPin, Phone, UserRound } from "lucide-react";
import { ApiError } from "@/shared/api/http.js";
import { useToast } from "@/shared/components/common/Toast.jsx";
import { SideDrawer, drawerButton } from "@/shared/components/common/SideDrawer.jsx";
import { FormField, SegmentedControl } from "@/shared/components/common/FormField.jsx";
import { createCompany, updateCompany } from "../../../services/companiesService.js";
import {
  companyApiErrors,
  companyToForm,
  EMPTY_COMPANY_FORM,
  hasAddress,
  hasCoords,
  toCreateBody,
  toPatch,
  validateCompanyForm,
} from "../../../companies.domain.js";

const LOCATION_MODES = [
  ["address", "Address"],
  ["coordinates", "Coordinates"],
  ["both", "Both"],
];

const Field = (props) => <FormField idPrefix="company" {...props} />;

/**
 * Slide-over form for adding (company = null) or editing a company.
 * Saves through the API, refreshes the companies lists, then closes.
 */
export function CompanyDrawer({ open, company, onClose }) {
  const editing = Boolean(company);
  const toast = useToast();
  const { mutate } = useSWRConfig();
  const formRef = useRef(null);
  const [values, setValues] = useState(EMPTY_COMPANY_FORM);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [geo, setGeo] = useState({ busy: false, error: "" });

  // Reset the form each time the drawer opens.
  useEffect(() => {
    if (!open) return undefined;
    setValues(company ? companyToForm(company) : EMPTY_COMPANY_FORM);
    setTouched({});
    setSubmitted(false);
    setServerErrors({});
    setFormError("");
    setBusy(false);
    setGeo({ busy: false, error: "" });
    const focus = setTimeout(() => formRef.current?.querySelector("input")?.focus(), 280);
    return () => clearTimeout(focus);
  }, [open, company]);

  const clientErrors = useMemo(() => validateCompanyForm(values), [values]);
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
    const patch = editing ? toPatch(company, values) : null;
    if (editing && !Object.keys(patch).length) {
      setFormError("Nothing has changed, so there is nothing to save.");
      return;
    }

    setBusy(true);
    try {
      await (editing ? updateCompany(company._id, patch) : createCompany(toCreateBody(values)));
      // Refresh every cached companies list (paged list and the full list other pages use).
      await mutate((key) => key === "companies" || (Array.isArray(key) && key[0] === "companies"));
      toast.success(`${editing ? "Updated" : "Added"} ${values.companyName.trim()} (${values.companyCode.trim().toUpperCase()})`);
      setBusy(false);
      onClose();
    } catch (error) {
      const normalized = error instanceof ApiError ? error : new ApiError(error?.message || "Unable to save company.");
      const mapped = companyApiErrors(normalized);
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
      eyebrow="Carrier registry"
      title={editing ? `Edit ${company.companyName}` : "Add Company"}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={drawerButton.secondary}>
            Cancel
          </button>
          <button type="submit" form="company-drawer-form" disabled={busy} className={drawerButton.primary}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            {editing ? "Save changes" : "Save Company"}
          </button>
        </>
      }
    >
      <form id="company-drawer-form" ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5 p-6">
        <Field name="companyName" label="Company name" icon={Building2} autoComplete="organization" {...bind("companyName")} />
        <Field
          name="companyCode"
          label="Short code"
          icon={Hash}
          mono
          maxLength={8}
          hint="Unique carrier code shown in badge pills."
          {...bind("companyCode")}
          onChange={(event) => update({ companyCode: event.target.value.toUpperCase() })}
        />
        <Field name="ownerName" label="Owner name" icon={UserRound} autoComplete="name" {...bind("ownerName")} />
        <Field
          name="phoneNumber"
          label="Phone number"
          icon={Phone}
          mono
          type="tel"
          inputMode="tel"
          hint="10-digit Indian mobile number; +91 is optional."
          autoComplete="tel"
          {...bind("phoneNumber")}
        />
        <Field name="email" label="Email address" icon={Mail} type="email" inputMode="email" autoComplete="email" {...bind("email")} />

        {/* Location */}
        <div className="space-y-3 border-t border-slate-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
              <MapPin className="size-3.5 text-slate-400" />
              Location <span className="text-red-600">*</span>
            </p>
            <SegmentedControl label="Location type" value={values.mode} onChange={(mode) => update({ mode })} options={LOCATION_MODES} />
          </div>

          {serverErrors.location && (
            <p data-location-error tabIndex={-1} role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {serverErrors.location}
            </p>
          )}

          {hasAddress(values.mode) && (
            <div className="space-y-3">
              <Field name="fullAddress" label="Full address" autoComplete="street-address" {...bind("fullAddress")} />
              <div className="grid grid-cols-2 gap-3">
                <Field name="city" label="City" autoComplete="address-level2" {...bind("city")} />
                <Field name="state" label="State" autoComplete="address-level1" {...bind("state")} />
              </div>
              <Field name="pincode" label="Pincode" mono inputMode="numeric" maxLength={6} autoComplete="postal-code" {...bind("pincode")} />
            </div>
          )}

          {hasCoords(values.mode) && (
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
