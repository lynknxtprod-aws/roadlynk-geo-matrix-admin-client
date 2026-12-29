import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, ExternalLink, MapPin, Route, Send } from "lucide-react";

import { Button } from "@/shared/components/common/Button.jsx";
import { useToast } from "@/shared/components/common/Toast.jsx";
import { formatDate } from "./tripDetailsUi.jsx";
import { updateRouteDeviationReason } from "./services/tripsService.js";

const MAX_REASON = 1000;

const hasReason = (deviation) => Boolean(deviation.reason?.trim());

function formatOffRoute(meters) {
  const value = Number(meters);
  if (!Number.isFinite(value)) return "—";
  return value >= 1000
    ? `${(value / 1000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} km off route`
    : `${Math.round(value).toLocaleString("en-IN")} m off route`;
}

function timeAgo(value) {
  const ms = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "";
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

function Field({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm text-foreground">{children}</dd>
    </div>
  );
}

function CopyButton({ value, label }) {
  const toast = useToast();
  return (
    <button
      type="button"
      aria-label={`Copy ${label}`}
      title={`Copy ${label}`}
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        toast?.success?.(`${label} copied`);
      }}
      className="ml-1.5 inline-flex rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
    >
      <Copy className="size-3.5" />
    </button>
  );
}

/** Who saved the reason: the trip's driver by name, otherwise the role. */
function updatedBy(deviation, trip) {
  const role = deviation.reasonUpdatedByRole;
  if (!role) return "—";
  const driverId = trip.driver?._id ?? trip.driver?.id ?? trip.driverId;
  if (role === "driver" && driverId && String(driverId) === String(deviation.reasonUpdatedById)) {
    return `Driver · ${trip.driver?.driverName || trip.driver?.name || "trip driver"}`;
  }
  return role === "admin" ? "Admin" : "Driver";
}

function DeviationCard({ deviation, number, total, trip, tripId, onSaved }) {
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const done = hasReason(deviation);
  const location = deviation.location;
  const coordinates = location ? `${Number(location.lat).toFixed(6)}, ${Number(location.lng).toFixed(6)}` : "";

  const submit = async (event) => {
    event.preventDefault();
    const text = reason.trim();
    if (!text) return setError("Enter the reason for this deviation.");
    if (text.length > MAX_REASON) return setError(`Keep the reason within ${MAX_REASON} characters.`);
    setSaving(true);
    setError("");
    try {
      const saved = await updateRouteDeviationReason(tripId || trip._id || trip.tripId, deviation.deviationId, text);
      onSaved(deviation.deviationId, {
        reason: saved?.reason ?? text,
        reasonUpdatedAt: saved?.reasonUpdatedAt ?? new Date().toISOString(),
        reasonUpdatedByRole: saved?.reasonUpdatedByRole ?? "admin",
        reasonUpdatedById: saved?.reasonUpdatedById ?? null,
      });
      toast?.success?.(`Reason saved for deviation ${number}.`);
    } catch (err) {
      setError(err?.message || "Could not save the reason. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <article
      aria-label={`Deviation ${number} of ${total}`}
      className={`rounded-xl border bg-card p-5 shadow-sm ${done ? "border-border/70" : "border-amber-300"}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-semibold">
            Deviation {number} <span className="font-normal text-muted-foreground">of {total}</span>
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatDate(deviation.at)}
            {timeAgo(deviation.at) ? ` · ${timeAgo(deviation.at)}` : ""}
          </p>
        </div>
        {done ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="size-3.5" /> Reason submitted
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
            <AlertTriangle className="size-3.5" /> Reason needed
          </span>
        )}
      </header>

      <dl className="mt-4 grid gap-4 sm:grid-cols-3">
        <Field label="Distance from route">{formatOffRoute(deviation.distanceFromRouteMeters)}</Field>
        <Field label="Location">
          {location ? (
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-mono text-xs tabular-nums">{coordinates}</span>
              <CopyButton value={coordinates} label="Location" />
              <a
                href={`https://www.google.com/maps?q=${location.lat},${location.lng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
              >
                <MapPin className="size-3.5" /> Open in Google Maps <ExternalLink className="size-3" />
              </a>
            </span>
          ) : (
            "—"
          )}
        </Field>
        <Field label="Deviated at">{formatDate(deviation.at)}</Field>
      </dl>

      {done ? (
        <div className="mt-4 rounded-lg bg-secondary/60 p-4">
          <dl className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Field label="Reason">
                <span className="whitespace-pre-wrap">{deviation.reason}</span>
              </Field>
            </div>
            <Field label="Submitted at">{formatDate(deviation.reasonUpdatedAt)}</Field>
            <Field label="Submitted by">{updatedBy(deviation, trip)}</Field>
            <Field label="Submitted by (id)">
              {deviation.reasonUpdatedById ? (
                <span className="font-mono text-xs">{deviation.reasonUpdatedById}</span>
              ) : (
                "—"
              )}
            </Field>
          </dl>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-4">
          <label className="block text-sm font-medium" htmlFor={`reason-${deviation.deviationId}`}>
            Reason for route deviation
          </label>
          <textarea
            id={`reason-${deviation.deviationId}`}
            rows={3}
            maxLength={MAX_REASON}
            value={reason}
            disabled={saving}
            onChange={(event) => {
              setReason(event.target.value);
              if (error) setError("");
            }}
            placeholder="For example: Road closed near Perambalur, took the bypass."
            className="mt-1 w-full rounded-[6px] border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:bg-secondary"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <span className={`text-xs ${error ? "text-red-600" : "text-muted-foreground"}`} role={error ? "alert" : undefined}>
              {error || `${reason.trim().length} / ${MAX_REASON}`}
            </span>
            <Button type="submit" disabled={saving || !reason.trim()}>
              <Send className="size-4" />
              {saving ? "Submitting…" : "Submit reason"}
            </Button>
          </div>
        </form>
      )}

      <p className="mt-4 text-[11px] text-muted-foreground">
        Deviation id <span className="font-mono">{deviation.deviationId}</span>
        <CopyButton value={deviation.deviationId} label="Deviation id" />
      </p>
    </article>
  );
}

/**
 * Route deviations of a trip, newest first. Every deviation needs a reason: those without
 * one have their own form, submitted on its own; once saved, the reason is read-only.
 */
export function RouteDeviationsTab({ trip, tripId, onSaved }) {
  // Reasons saved here, shown at once while the trip reloads.
  const [savedHere, setSavedHere] = useState({});
  const [show, setShow] = useState("all");

  const deviations = useMemo(
    () =>
      (trip.routeDeviations ?? [])
        .map((deviation) => ({ ...deviation, ...savedHere[deviation.deviationId] }))
        .sort((a, b) => new Date(a.at) - new Date(b.at))
        .map((deviation, index) => ({ ...deviation, number: index + 1 }))
        .reverse(),
    [trip.routeDeviations, savedHere],
  );
  const pending = deviations.filter((deviation) => !hasReason(deviation)).length;
  const shown = deviations.filter((deviation) =>
    show === "pending" ? !hasReason(deviation) : show === "done" ? hasReason(deviation) : true,
  );

  const saved = (deviationId, values) => {
    setSavedHere((current) => ({ ...current, [deviationId]: values }));
    onSaved?.();
  };

  if (!deviations.length) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-border/70 bg-card px-6 py-12 text-center shadow-sm">
        <span className="flex size-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="size-5" />
        </span>
        <h2 className="mt-3 font-display text-sm font-semibold">No route deviations</h2>
        <p className="mt-1 text-xs text-muted-foreground">This truck has stayed on the approved route.</p>
      </div>
    );
  }

  const chips = [
    ["all", `All (${deviations.length})`],
    ["pending", `Needs reason (${pending})`],
    ["done", `Reason submitted (${deviations.length - pending})`],
  ];

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-semibold">
            <Route className="size-4 text-accent" />
            Route deviations
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {deviations.length} {deviations.length === 1 ? "deviation" : "deviations"} ·{" "}
            {pending ? (
              <span className="font-semibold text-amber-700">{pending} need a reason</span>
            ) : (
              <span className="font-semibold text-emerald-700">all have a reason</span>
            )}
            . Every deviation needs a reason; submit each one on its own.
          </p>
        </div>
        <div role="radiogroup" aria-label="Show deviations" className="flex gap-1 rounded-lg bg-secondary p-1">
          {chips.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={show === value}
              onClick={() => setShow(value)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${show === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {shown.length ? (
        shown.map((deviation) => (
          <DeviationCard
            key={deviation.deviationId}
            deviation={deviation}
            number={deviation.number}
            total={deviations.length}
            trip={trip}
            tripId={tripId}
            onSaved={saved}
          />
        ))
      ) : (
        <p className="rounded-xl border border-border/70 bg-card p-6 text-center text-sm text-muted-foreground">
          {show === "pending" ? "Every deviation has a reason." : "No reasons submitted yet."}
        </p>
      )}
    </div>
  );
}
