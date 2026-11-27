import { useEffect, useMemo, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { ArrowLeft, LocateFixed } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getCompanies, createCompany, updateCompany } from "./companies.api.js";
import {
  companyApiErrors,
  companyToForm,
  EMPTY_COMPANY_FORM,
  hasAddress,
  hasCoords,
  toCreateBody,
  toPatch,
  validateCompanyForm,
} from "./companies.domain.js";
import { ApiError } from "../../lib/api/http.js";
import { Button } from "../../components/ui/Button.jsx";
import { useToast } from "../../components/ui/Toast.jsx";

const LOCATION_MODES = [
  ["address", "Address"],
  ["coordinates", "Coordinates"],
  ["both", "Both"],
];

function Field({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  hint,
  className = "",
  mono = false,
  ...inputProps
}) {
  const id = `company-${name}`;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={name}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        aria-invalid={Boolean(error)}
        aria-describedby={
          [error ? errorId : "", hint ? hintId : ""]
            .filter(Boolean)
            .join(" ") || undefined
        }
        className={`h-10 w-full rounded-lg border bg-background px-3 text-sm shadow-sm outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20 ${error ? "border-destructive" : "border-input"} ${mono ? "font-mono" : ""}`}
        {...inputProps}
      />
      <div className="mt-1 min-h-4">
        {error ? (
          <p id={errorId} className="text-xs text-destructive">
            {error}
          </p>
        ) : hint ? (
          <p id={hintId} className="text-xs text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function FormSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-4" aria-busy="true">
      <div className="h-10 w-56 animate-pulse rounded bg-secondary" />
      <div className="h-[32rem] animate-pulse rounded-xl bg-secondary" />
    </div>
  );
}

export function CompanyFormPage({ editing = false }) {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();
  const formRef = useRef(null);
  const {
    data: companies,
    error: loadError,
    isLoading,
  } = useSWR(editing ? "companies" : null, getCompanies, {
    revalidateOnFocus: false,
  });
  const company = editing
    ? companies?.find((item) => item._id === companyId)
    : null;
  const [values, setValues] = useState(EMPTY_COMPANY_FORM);
  const initializedCompanyId = useRef(null);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [geo, setGeo] = useState({ busy: false, error: "" });

  // Initialize edit values once the companies collection has loaded.
  useEffect(() => {
    if (editing && company && initializedCompanyId.current !== company._id) {
      setValues(companyToForm(company));
      initializedCompanyId.current = company._id;
    }
  }, [editing, company]);

  const clientErrors = useMemo(() => validateCompanyForm(values), [values]);
  const errorFor = (key) =>
    serverErrors[key] ||
    (submitted || touched[key] ? clientErrors[key] : "") ||
    "";

  const updateValues = (patch) => {
    setValues((current) => ({ ...current, ...patch }));
    setServerErrors((current) => {
      const next = { ...current, location: "" };
      Object.keys(patch).forEach((key) => {
        next[key] = "";
      });
      return next;
    });
    setFormError("");
    setNotice("");
  };

  const focusFirstError = () =>
    window.requestAnimationFrame(() => {
      const element = formRef.current?.querySelector(
        '[aria-invalid="true"], [data-location-error]',
      );
      element?.focus();
      element?.scrollIntoView({ block: "center", behavior: "smooth" });
    });

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeo({ busy: false, error: "This browser can't share its location." });
      return;
    }
    setGeo({ busy: true, error: "" });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateValues({
          lat: position.coords.latitude.toFixed(6),
          lng: position.coords.longitude.toFixed(6),
        });
        setTouched((current) => ({ ...current, lat: true, lng: true }));
        setGeo({ busy: false, error: "" });
      },
      (error) =>
        setGeo({
          busy: false,
          error:
            error.code === 1
              ? "Location access was blocked. Allow it in your browser, or enter coordinates manually."
              : "Couldn't get your location. Enter coordinates manually.",
        }),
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
    const patch = editing ? toPatch(company, values) : null;
    if (editing && !Object.keys(patch).length) {
      setNotice("Nothing has changed, so there is nothing to save.");
      return;
    }

    setBusy(true);
    try {
      const saved = editing
        ? await updateCompany(company._id, patch)
        : await createCompany(toCreateBody(values));
      await mutateCache(
        "companies",
        (current = []) =>
          editing
            ? current.map((item) => (item._id === saved._id ? saved : item))
            : [saved, ...current],
        { revalidate: false },
      );
      toast.success(editing ? "Company updated" : "Company created");
      navigate("/companies");
    } catch (error) {
      const normalized =
        error instanceof ApiError
          ? error
          : new ApiError(error?.message || "Unable to save company.");
      const mapped = companyApiErrors(normalized);
      setServerErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
      toast.error(normalized.message || "Unable to save company.");
      setBusy(false);
      focusFirstError();
    }
  };

  if (editing && isLoading) return <FormSkeleton />;
  if (editing && loadError)
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-8 text-center">
        <p className="font-medium">Couldn't load company details</p>
        <p className="mt-2 text-sm text-destructive">{loadError.message}</p>
        <Button
          variant="secondary"
          className="mt-4"
          onClick={() => mutateCache("companies")}
        >
          Try again
        </Button>
      </div>
    );
  if (editing && companies && !company)
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-8 text-center">
        <p className="font-medium">Company not found</p>
        <p className="mt-2 text-sm text-muted-foreground">
          This company may have been removed, or the link may be incorrect.
        </p>
        <Link
          to="/companies"
          className="mt-4 inline-block text-sm font-medium text-accent hover:underline"
        >
          Back to companies
        </Link>
      </div>
    );

  const field = (key, label, options = {}) => (
    <Field
      key={key}
      name={key}
      label={label}
      value={values[key]}
      onChange={(event) => updateValues({ [key]: event.target.value })}
      onBlur={() => setTouched((current) => ({ ...current, [key]: true }))}
      error={errorFor(key)}
      hint={options.hint}
      type={options.type || "text"}
      inputMode={options.inputMode}
      autoComplete={options.autoComplete || "off"}
      autoFocus={options.autoFocus}
      mono={options.mono}
      className={options.className || ""}
    />
  );

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto max-w-3xl space-y-6"
    >
      <div className="flex items-center gap-4 border-b border-border pb-4">
        <Link
          to="/companies"
          aria-label="Back to companies"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-input bg-background shadow-sm hover:bg-secondary"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {editing ? "Edit company" : "Add company"}
          </h1>
          <p className="mt-1 truncate text-sm text-muted-foreground">
            {editing
              ? company?.companyName
              : "Register a transport company on RoadLynk."}
          </p>
        </div>
      </div>
      <div className="space-y-8 rounded-xl border border-border/70 bg-card px-4 py-6 shadow-card sm:px-6">
        <section className="space-y-4">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">
            Company information
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {field("companyName", "Company name", {
              autoComplete: "organization",
              autoFocus: !editing,
            })}
            {field("companyCode", "Company code", {
              mono: true,
              hint: "A unique code for this company.",
            })}
            {field("ownerName", "Owner name", {
              autoComplete: "name",
              className: "sm:col-span-2",
            })}
            {field("email", "Email", {
              type: "email",
              inputMode: "email",
              autoComplete: "email",
            })}
            {field("phoneNumber", "Phone number", {
              type: "tel",
              inputMode: "tel",
              autoComplete: "tel",
              hint: "Indian mobile number: 10 digits; +91 is optional.",
            })}
          </div>
        </section>
        <section
          className="space-y-4"
          aria-labelledby="company-location-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="company-location-heading"
                className="font-display text-sm font-semibold uppercase tracking-[0.16em]"
              >
                Location
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Provide an address, coordinates, or both.
              </p>
            </div>
            <div
              role="radiogroup"
              aria-label="Location type"
              className="inline-flex rounded-lg border border-border bg-secondary p-1"
            >
              {LOCATION_MODES.map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={values.mode === mode}
                  onClick={() => updateValues({ mode })}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${values.mode === mode ? "accent-fill shadow-sm" : "text-muted-foreground hover:bg-card hover:text-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {serverErrors.location && (
            <p
              data-location-error
              tabIndex={-1}
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {serverErrors.location}
            </p>
          )}
          {hasAddress(values.mode) && (
            <fieldset className="space-y-3 rounded-lg border border-border p-4">
              <legend className="px-1 text-sm font-semibold">Address</legend>
              {field("fullAddress", "Full Address", {
                autoComplete: "street-address",
              })}
              <div className="grid gap-3 sm:grid-cols-3">
                {field("city", "City", {
                  autoComplete: "address-level2",
                })}
                {field("state", "State", {
                  autoComplete: "address-level1",
                })}
                {field("pincode", "Pincode", {
                  inputMode: "numeric",
                  mono: true,
                  autoComplete: "postal-code",
                })}
              </div>
            </fieldset>
          )}
          {hasCoords(values.mode) && (
            <fieldset className="space-y-3 rounded-lg border border-border p-4">
              <legend className="px-1 text-sm font-semibold">
                Coordinates
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {field("lat", "Latitude", {
                  type: "number",
                  inputMode: "decimal",
                  mono: true,
                })}
                {field("lng", "Longitude", {
                  type: "number",
                  inputMode: "decimal",
                  mono: true,
                })}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="secondary"
                  type="button"
                  onClick={useMyLocation}
                  loading={geo.busy}
                >
                  <LocateFixed />
                  Use my current location
                </Button>
                {geo.error && (
                  <p role="alert" className="text-xs text-amber-700">
                    {geo.error}
                  </p>
                )}
              </div>
            </fieldset>
          )}
        </section>
      </div>
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-border bg-card px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      {formError && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {formError}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <Button
          variant="secondary"
          type="button"
          onClick={() => navigate("/companies")}
        >
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          {editing ? "Save changes" : "Add company"}
        </Button>
      </div>
    </form>
  );
}
