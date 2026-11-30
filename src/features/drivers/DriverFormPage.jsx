import { useMemo, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSWRConfig } from "swr";

import { createDriver } from "./drivers.api.js";
import {
  driverApiErrors,
  normalizeLicence,
  normalizeMobile,
  validateDriverForm,
} from "./drivers.domain.js";
import { ApiError } from "../../lib/api/http.js";
import { Button } from "../../components/ui/Button.jsx";
import { useToast } from "../../components/ui/Toast.jsx";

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
  ...props
}) {
  const id = `driver-${name}`;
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
          error ? `${id}-error` : hint ? `${id}-hint` : undefined
        }
        className={`h-10 w-full rounded-lg border bg-background px-3 text-sm shadow-sm outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20 ${error ? "border-destructive" : "border-input"} ${mono ? "font-mono" : ""}`}
        {...props}
      />
      <div className="mt-1 min-h-4">
        {error ? (
          <p id={`${id}-error`} className="text-xs text-destructive">
            {error}
          </p>
        ) : hint ? (
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function DriverFormPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();
  const formRef = useRef(null);
  const [values, setValues] = useState({
    driverName: "",
    mobileNumber: "",
    email: "",
    licenceNumber: "",
    password: "",
  });
  // Until the admin types their own password, it mirrors the mobile number.
  const [passwordEdited, setPasswordEdited] = useState(false);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const errors = useMemo(() => validateDriverForm(values), [values]);
  const errorFor = (key) =>
    serverErrors[key] || (submitted || touched[key] ? errors[key] : "") || "";
  const update = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setServerErrors((current) => ({ ...current, [key]: "" }));
    setFormError("");
  };
  const updateMobile = (value) => {
    update("mobileNumber", value);
    if (!passwordEdited) update("password", normalizeMobile(value));
  };
  const updatePassword = (value) => {
    update("password", value);
    // Clearing the field hands control back to the mobile number.
    setPasswordEdited(value !== "");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    if (Object.keys(errors).length) {
      formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    setBusy(true);
    setFormError("");
    try {
      await createDriver(companyId, {
        driverName: values.driverName.trim(),
        mobileNumber: normalizeMobile(values.mobileNumber),
        email: values.email.trim().toLowerCase(),
        licenceNumber: normalizeLicence(values.licenceNumber),
        password: values.password,
      });
      await mutateCache(
        (key) =>
          Array.isArray(key) && key[0] === "drivers" && key[1] === companyId,
        undefined,
        { revalidate: true },
      );
      toast.success("Driver registered successfully");
      navigate(`/companies/${encodeURIComponent(companyId)}/drivers`);
    } catch (error) {
      const normalized =
        error instanceof ApiError
          ? error
          : new ApiError(error?.message || "Unable to register driver.");
      const mapped = driverApiErrors(normalized);
      setServerErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
      setBusy(false);
      requestAnimationFrame(() =>
        formRef.current?.querySelector('[aria-invalid="true"]')?.focus(),
      );
    }
  };

  const basePath = `/companies/${encodeURIComponent(companyId)}/drivers`;
  return (
    <form
      ref={formRef}
      onSubmit={submit}
      noValidate
      className="mx-auto max-w-3xl space-y-6"
    >
      <div className="flex items-center gap-4 border-b border-border pb-4">
        <Link
          to={basePath}
          aria-label="Back to drivers"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-input bg-background shadow-sm hover:bg-secondary"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Add driver
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Register a driver for this company.
          </p>
        </div>
      </div>
      <div className="space-y-8 rounded-xl border border-border/70 bg-card px-4 py-6 shadow-card sm:px-6">
        <section className="space-y-4">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">
            Driver information
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Driver name"
              name="driverName"
              value={values.driverName}
              onChange={(event) => update("driverName", event.target.value)}
              onBlur={() =>
                setTouched((current) => ({ ...current, driverName: true }))
              }
              error={errorFor("driverName")}
              autoComplete="name"
              autoFocus
              className="sm:col-span-2"
            />
            <Field
              label="Mobile number"
              name="mobileNumber"
              value={values.mobileNumber}
              onChange={(event) => updateMobile(event.target.value)}
              onBlur={() =>
                setTouched((current) => ({ ...current, mobileNumber: true }))
              }
              error={errorFor("mobileNumber")}
              hint="10-digit Indian mobile number. +91 prefix is optional."
              // placeholder="9876543210"
              inputMode="tel"
              autoComplete="tel"
            />
            <Field
              label="Email address"
              name="email"
              value={values.email}
              onChange={(event) => update("email", event.target.value)}
              onBlur={() =>
                setTouched((current) => ({ ...current, email: true }))
              }
              error={errorFor("email")}
              // placeholder="driver@example.com"
              type="email"
              autoComplete="email"
            />
            <Field
              label="Driving licence number"
              name="licenceNumber"
              value={values.licenceNumber}
              onChange={(event) =>
                update("licenceNumber", event.target.value.toUpperCase())
              }
              onBlur={() =>
                setTouched((current) => ({ ...current, licenceNumber: true }))
              }
              error={errorFor("licenceNumber")}
              hint="State code + RTO code + licence number."
              // placeholder="TN01 20190012345"
              mono
              className="sm:col-span-2"
            />
            <Field
              label="Password"
              name="password"
              value={values.password}
              onChange={(event) => updatePassword(event.target.value)}
              onBlur={() =>
                setTouched((current) => ({ ...current, password: true }))
              }
              error={errorFor("password")}
              hint={
                passwordEdited
                  ? "Custom password. Clear the field to use the mobile number again."
                  : "Defaults to the mobile number. Type to set a different one."
              }
              autoComplete="new-password"
              mono
              className="sm:col-span-2"
            />
          </div>
        </section>
        {formError && (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
          >
            {formError}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-5">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(basePath)}
          >
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            Register driver
          </Button>
        </div>
      </div>
    </form>
  );
}
