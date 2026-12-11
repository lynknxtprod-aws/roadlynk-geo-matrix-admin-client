import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "@/shared/api/http.js";

/**
 * Form state for a create drawer: values, touched/submitted validation,
 * server field errors, and a busy flag. Resets each time `open` turns true.
 *
 * `submit(values)` runs only when `validate(values)` returns no errors.
 * If it throws, `mapApiErrors(error)` must return `{ fieldErrors, formError }`.
 */
export function useDrawerForm({ open, initialValues, validate, mapApiErrors, submit }) {
  const formRef = useRef(null);
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [geo, setGeo] = useState({ busy: false, error: "" });

  useEffect(() => {
    if (!open) return undefined;
    setValues(initialValues);
    setTouched({});
    setSubmitted(false);
    setServerErrors({});
    setFormError("");
    setBusy(false);
    setGeo({ busy: false, error: "" });
    // Focus the first field once the drawer has slid in.
    const focus = setTimeout(() => formRef.current?.querySelector("input")?.focus(), 280);
    return () => clearTimeout(focus);
    // initialValues is a constant per drawer; only reopening should reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const clientErrors = useMemo(() => validate(values), [validate, values]);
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
      await submit(values);
      setBusy(false);
    } catch (error) {
      const normalized = error instanceof ApiError ? error : new ApiError(error?.message || "Unable to save.");
      const mapped = mapApiErrors(normalized);
      setServerErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
      setBusy(false);
      focusFirstError();
    }
  };

  return { formRef, values, update, bind, busy, geo, useMyLocation, serverErrors, formError, handleSubmit };
}
