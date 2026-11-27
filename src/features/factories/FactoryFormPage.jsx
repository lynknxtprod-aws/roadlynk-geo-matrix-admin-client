import { useEffect, useMemo, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { ArrowLeft, LocateFixed } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { createFactory, getFactory, updateFactory } from "./factories.api.js";

import {
  EMPTY_FACTORY_FORM,
  factoryApiErrors,
  factoryToForm,
  toCreateFactoryBody,
  toUpdateFactoryBody,
  validateFactoryForm,
} from "./factories.domain.js";

import { ApiError } from "../../lib/api/http.js";
import { Button } from "../../components/ui/Button.jsx";
import { useToast } from "../../components/ui/Toast.jsx";

const LOCATION_MODES = [
  // ["address", "Address"],
  // ["coordinates", "Coordinates"],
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
  const id = `factory-${name}`;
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
        className={`h-10 w-full rounded-lg border bg-background px-3 text-sm shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-accent focus:ring-2 focus:ring-accent/20 ${
          error ? "border-destructive" : "border-input"
        } ${mono ? "font-mono" : ""}`}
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

export function FactoryFormPage({ editing = false }) {
  const { companyId, clientId, factoryId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();

  const formRef = useRef(null);
  const initializedFactoryId = useRef(null);

  const basePath = `/companies/${encodeURIComponent(
    companyId,
  )}/clients/${encodeURIComponent(clientId)}/factories`;

  const clientName = location.state?.clientName;

  const {
    data: factory,
    error: loadError,
    isLoading,
    mutate: mutateFactory,
  } = useSWR(
    editing && companyId && clientId && factoryId
      ? ["factory", companyId, clientId, factoryId]
      : null,
    ([, company, client, id]) => getFactory(company, client, id),
    { revalidateOnFocus: false },
  );

  const [values, setValues] = useState(EMPTY_FACTORY_FORM);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [geo, setGeo] = useState({ busy: false, error: "" });

  useEffect(() => {
    if (editing && factory && initializedFactoryId.current !== factory._id) {
      setValues(factoryToForm(factory));
      initializedFactoryId.current = factory._id;
    }
  }, [editing, factory]);

  const clientErrors = useMemo(() => validateFactoryForm(values), [values]);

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
        error: "This browser can't share its location.",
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
              ? "Location access was blocked. Allow it in your browser, or enter coordinates manually."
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
    setNotice("");

    if (Object.keys(clientErrors).length) {
      focusFirstError();
      return;
    }

    const payload = editing
      ? toUpdateFactoryBody(factory, values)
      : toCreateFactoryBody(values);

    if (editing && !Object.keys(payload).length) {
      setNotice("Nothing has changed, so there is nothing to save.");
      return;
    }

    setBusy(true);

    try {
      const saved = editing
        ? await updateFactory(companyId, clientId, factoryId, payload)
        : await createFactory(companyId, clientId, payload);

      await mutateCache(
        (key) =>
          Array.isArray(key) &&
          key[0] === "factories" &&
          key[1] === companyId &&
          key[2] === clientId,
        undefined,
        { revalidate: true },
      );

      if (editing) {
        await mutateFactory(saved, { revalidate: false });
      }

      toast.success(editing ? "Factory updated" : "Factory created");

      navigate(
        editing ? `${basePath}/${encodeURIComponent(factoryId)}` : basePath,
        {
          state: { clientName },
        },
      );
    } catch (error) {
      const normalized =
        error instanceof ApiError
          ? error
          : new ApiError(error?.message || "Unable to save factory.");

      const mapped = factoryApiErrors(normalized);

      setServerErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
      setBusy(false);
      focusFirstError();
    }
  };

  if (editing && isLoading) {
    return <FormSkeleton />;
  }

  if (editing && loadError) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-8 text-center">
        <p className="font-medium">Couldn't load factory details</p>

        <p className="mt-2 text-sm text-destructive">{loadError.message}</p>

        <Button
          variant="secondary"
          className="mt-4"
          onClick={() => mutateFactory()}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (editing && factory === null) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-8 text-center">
        <p className="font-medium">Factory not found</p>
        <Link
          to={basePath}
          state={{ clientName }}
          className="mt-4 inline-block text-sm font-medium text-accent hover:underline"
        >
          Back to factories
        </Link>
      </div>
    );
  }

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
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto max-w-3xl space-y-6"
    >
      {/* Header */}
      <div className="flex items-center gap-4 border-b border-border pb-4">
        <Link
          to={editing ? `${basePath}/${factoryId}` : basePath}
          state={{ clientName }}
          aria-label="Back to factories"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-input bg-background shadow-sm hover:bg-secondary"
        >
          <ArrowLeft className="size-4" />
        </Link>

        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {editing ? "Edit factory" : "Add factory"}
          </h1>

          <p className="mt-1 truncate text-sm text-muted-foreground">
            {editing
              ? factory?.factoryName
              : clientName
                ? `Register a factory for ${clientName}.`
                : "Register a factory for this client."}
          </p>
        </div>
      </div>

      <div className="space-y-8 rounded-xl border border-border/70 bg-card px-4 py-6 shadow-card sm:px-6">
        {/* Factory information */}
        <section className="space-y-4">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">
            Factory information
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            {field("factoryName", "Factory name", {
              autoComplete: "organization",
              autoFocus: !editing,
              className: "sm:col-span-2",
            })}

            {field("factoryCode", "Factory code", {
              mono: true,
              hint: "Optional. 2–20 letters, numbers or hyphens.",
              className: "sm:col-span-2",
            })}
          </div>
        </section>

        {/* Location */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">
                Factory location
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
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    values.mode === mode
                      ? "accent-fill shadow-sm"
                      : "text-muted-foreground hover:bg-card hover:text-foreground"
                  }`}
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

          {(values.mode === "address" || values.mode === "both") && (
            <div className="grid gap-3 sm:grid-cols-2">
              {field("fullAddress", "Full address", {
                className: "sm:col-span-2",
              })}

              {field("city", "City", {})}

              {field("district", "District", {})}

              {field("state", "State", {})}

              {field("pincode", "PIN code", {
                inputMode: "numeric",
                mono: true,
                hint: "Enter a valid 6-digit Indian PIN code.",
              })}
            </div>
          )}

          {(values.mode === "coordinates" || values.mode === "both") && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">GPS coordinates</p>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={useMyLocation}
                  loading={geo.busy}
                >
                  <LocateFixed />
                  Use my location
                </Button>
              </div>

              {geo.error && (
                <p className="text-xs text-destructive">{geo.error}</p>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {field("lat", "Latitude", {
                  inputMode: "decimal",
                  mono: true,
                })}

                {field("lng", "Longitude", {
                  inputMode: "decimal",
                  mono: true,
                })}
              </div>

              <p className="text-xs text-muted-foreground">
                Latitude: -90 to 90. Longitude: -180 to 180.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Feedback */}
      {notice && (
        <p className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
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

      {/* Actions */}
      <div className="flex flex-wrap justify-end gap-3">
        <Button
          variant="secondary"
          type="button"
          onClick={() =>
            navigate(editing ? `${basePath}/${factoryId}` : basePath, {
              state: { clientName },
            })
          }
        >
          Cancel
        </Button>

        <Button type="submit" loading={busy}>
          {editing ? "Save changes" : "Add factory"}
        </Button>
      </div>
    </form>
  );
}
