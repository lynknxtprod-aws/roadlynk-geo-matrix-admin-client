import { useCallback, useEffect, useRef, useState } from "react";
import { Check, LoaderCircle, X, XCircle } from "lucide-react";

/** Error snackbar state; messages auto-hide after a few seconds. */
export function useSnackbar(timeout = 5000) {
  const [snack, setSnack] = useState(null);
  const timerRef = useRef(0);

  const dismiss = useCallback(() => {
    window.clearTimeout(timerRef.current);
    setSnack(null);
  }, []);

  const showError = useCallback((message) => {
    window.clearTimeout(timerRef.current);
    // A new id re-triggers the entry animation when the same message repeats.
    setSnack({ id: Date.now(), message });
    timerRef.current = window.setTimeout(() => setSnack(null), timeout);
  }, [timeout]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  return { snack, showError, dismiss };
}

/**
 * Snackbar shown inside the map frame (so it is visible in full screen too).
 * Place it in a positioned container.
 */
export function GeofenceSnackbar({ snack, onDismiss }) {
  if (!snack) return null;
  return (
    <div
      key={snack.id}
      role="alert"
      className="pointer-events-auto flex max-w-md items-start gap-3 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-xl"
    >
      <XCircle className="mt-0.5 size-4 shrink-0 text-red-400" />
      <p className="min-w-0 flex-1">{snack.message}</p>
      <button type="button" onClick={onDismiss} aria-label="Dismiss" className="text-slate-400 hover:text-white">
        <X className="size-4" />
      </button>
    </div>
  );
}

/** Round floating tick button that saves the geofences. */
export function GeofenceSaveButton({ onClick, saving, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || saving}
      title="Save geofences"
      aria-label="Save geofences"
      className="pointer-events-auto grid size-14 place-items-center rounded-full bg-emerald-600 text-white shadow-xl ring-4 ring-white/70 transition hover:scale-105 hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
    >
      {saving ? <LoaderCircle className="size-6 animate-spin" /> : <Check className="size-7" strokeWidth={3} />}
    </button>
  );
}
