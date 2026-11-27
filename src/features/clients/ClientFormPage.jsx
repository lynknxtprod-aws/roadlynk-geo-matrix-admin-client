import { useMemo, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { ArrowLeft, LocateFixed } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { createClient } from "./clients.api.js";
import {
  EMPTY_CLIENT_FORM,
  hasAddress,
  hasCoordinates,
  validateClientForm,
  toCreateClientBody,
  clientApiErrors,
} from "./clients.domain.js";

import { ApiError } from "../../lib/api/http.js";
import { Button } from "../../components/ui/Button.jsx";
import { useToast } from "../../components/ui/Toast.jsx";

const LOCATION_MODES = [
  { value: "address", label: "Address" },
  { value: "coordinates", label: "Coordinates" },
  { value: "both", label: "Both" },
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
  ...inputProps
}) {
  const id = `client-${name}`;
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
        className={`h-10 w-full rounded-lg border bg-background px-3 text-sm shadow-sm outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20 ${
          error ? "border-destructive" : "border-input"
        }`}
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

function Section({ title, description, children }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">
          {title}
        </h2>

        {description && (
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        )}
      </div>

      {children}
    </section>
  );
}

export function ClientFormPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();

  const formRef = useRef(null);

  const [values, setValues] = useState(EMPTY_CLIENT_FORM);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [geo, setGeo] = useState({
    busy: false,
    error: "",
  });

  const clientErrors = useMemo(() => validateClientForm(values), [values]);

  const companyBase = `/companies/${encodeURIComponent(companyId)}`;
  const clientsPath = `${companyBase}/clients`;

  const errorFor = (key) =>
    serverErrors[key] ||
    (submitted || touched[key] ? clientErrors[key] : "") ||
    "";

  const updateValues = (patch) => {
    setValues((current) => ({
      ...current,
      ...patch,
    }));

    setServerErrors((current) => {
      const next = { ...current };

      Object.keys(patch).forEach((key) => {
        next[key] = "";
      });

      const locationFields = [
        "fullAddress",
        "city",
        "district",
        "state",
        "pincode",
        "lat",
        "lng",
      ];

      if (
        patch.locationMode ||
        locationFields.some((key) => Object.hasOwn(patch, key))
      ) {
        next.location = "";
      }

      return next;
    });

    setFormError("");
  };

  const focusFirstError = () => {
    window.requestAnimationFrame(() => {
      const element = formRef.current?.querySelector(
        '[aria-invalid="true"], [data-location-error]',
      );

      element?.focus();
      element?.scrollIntoView({
        block: "center",
        behavior: "smooth",
      });
    });
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeo({
        busy: false,
        error: "This browser does not support location access.",
      });
      return;
    }

    setGeo({ busy: true, error: "" });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateValues({
          lat: position.coords.latitude.toFixed(6),
          lng: position.coords.longitude.toFixed(6),
        });

        setTouched((current) => ({
          ...current,
          lat: true,
          lng: true,
        }));

        setGeo({ busy: false, error: "" });
      },
      (error) => {
        setGeo({
          busy: false,
          error:
            error.code === 1
              ? "Location access was denied. Allow it in your browser or enter coordinates manually."
              : "Couldn't get your location. Enter coordinates manually.",
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
      },
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (busy) return;

    setSubmitted(true);
    setFormError("");

    if (Object.keys(clientErrors).length > 0) {
      focusFirstError();
      return;
    }

    setBusy(true);

    try {
      const payload = toCreateClientBody(values);

      await createClient(companyId, payload);

      await mutateCache(["clients", companyId, 1]);

      toast.success("Client created successfully");

      navigate(clientsPath);
    } catch (error) {
      const normalized =
        error instanceof ApiError
          ? error
          : new ApiError(error?.message || "Unable to save client.");

      const mapped = clientApiErrors(normalized);

      setServerErrors(mapped.fieldErrors);
      setFormError(mapped.formError);

      toast.error(normalized.message || "Unable to save client.");

      focusFirstError();
    } finally {
      setBusy(false);
    }
  };

  const field = (key, label, options = {}) => (
    <Field
      key={key}
      name={key}
      label={label}
      value={values[key]}
      onChange={(event) => updateValues({ [key]: event.target.value })}
      onBlur={() =>
        setTouched((current) => ({
          ...current,
          [key]: true,
        }))
      }
      error={errorFor(key)}
      hint={options.hint}
      type={options.type || "text"}
      inputMode={options.inputMode}
      autoComplete={options.autoComplete || "off"}
      required={options.required}
      min={options.min}
      max={options.max}
      step={options.step}
      autoFocus={options.autoFocus}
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
          to={clientsPath}
          aria-label="Back to clients"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-input bg-background shadow-sm hover:bg-secondary"
        >
          <ArrowLeft className="size-4" />
        </Link>

        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Add client
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Register a client under this company.
          </p>
        </div>
      </div>

      <div className="space-y-8 rounded-xl border border-border/70 bg-card px-4 py-6 shadow-card sm:px-6">
        <Section
          title="Client information"
          description="Enter the client's registered and contact information."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {field("clientName", "Client name", {
              autoComplete: "organization",
              autoFocus: true,
            })}

            {field("clientCode", "Client code", {
              hint: "2–12 letters, numbers or hyphens. Must be unique within this company.",
            })}

            {field("contactPerson", "Contact person", {
              autoComplete: "name",
            })}

            {field("phone", "Phone number", {
              type: "tel",
              inputMode: "tel",
              autoComplete: "tel",
              hint: "Indian mobile number. +91 is optional.",
            })}

            {field("email", "Email address", {
              type: "email",
              inputMode: "email",
              autoComplete: "email",
              className: "sm:col-span-2",
            })}

            {field("zoneKm", "Zone radius (km)", {
              type: "number",
              className:
                "sm:max-w-xs [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
              inputMode: "numeric",
              min: "0.1",
              max: "50",
              step: "0.5",
              hint: "Allowed range: 0.1 to 50 km.",
            })}
          </div>
        </Section>

        <div className="border-t border-border/70" />

        <Section
          title="Head office location"
          description="Provide an address, coordinates, or both."
        >
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Head office location type"
          >
            {LOCATION_MODES.map((mode) => {
              const active = values.locationMode === mode.value;

              return (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => updateValues({ locationMode: mode.value })}
                  aria-pressed={active}
                  className={`h-9 rounded-lg border px-4 text-sm font-medium transition-colors ${
                    active
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-input bg-background text-muted-foreground hover:bg-secondary"
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          {serverErrors.location && (
            <p
              data-location-error
              tabIndex={-1}
              className="text-xs text-destructive outline-none"
            >
              {serverErrors.location}
            </p>
          )}

          {hasAddress(values.locationMode) && (
            <div className="space-y-4">
              <h3 className="text-sm font-medium">Address details</h3>

              <div className="grid gap-3 sm:grid-cols-2">
                {field("fullAddress", "Full address", {
                  className: "sm:col-span-2",
                  autoComplete: "street-address",
                })}

                {field("city", "City", {
                  autoComplete: "address-level2",
                })}

                {field("district", "District")}

                {field("state", "State", {
                  autoComplete: "address-level1",
                })}

                {field("pincode", "PIN code", {
                  inputMode: "numeric",
                  autoComplete: "postal-code",
                  maxLength: 6,
                })}
              </div>
            </div>
          )}

          {hasCoordinates(values.locationMode) && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-medium">GPS coordinates</h3>

                <Button
                  type="button"
                  variant="secondary"
                  loading={geo.busy}
                  onClick={useMyLocation}
                >
                  <LocateFixed />
                  Use current location
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {field("lat", "Latitude", {
                  type: "number",
                  inputMode: "decimal",
                  step: "any",
                  min: "-90",
                  max: "90",
                })}

                {field("lng", "Longitude", {
                  type: "number",
                  inputMode: "decimal",
                  step: "any",
                  min: "-180",
                  max: "180",
                })}
              </div>

              {geo.error && (
                <p className="text-xs text-destructive">{geo.error}</p>
              )}
            </div>
          )}
        </Section>

        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            {formError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border/70 pt-5">
          <Button
            variant="secondary"
            onClick={() => navigate(clientsPath)}
            disabled={busy}
          >
            Cancel
          </Button>

          <Button type="submit" loading={busy}>
            Create client
          </Button>
        </div>
      </div>
    </form>
  );
}
