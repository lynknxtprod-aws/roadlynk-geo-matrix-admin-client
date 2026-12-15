import { useEffect, useRef, useState } from "react";
import { Camera, Crosshair, MapPin, PackageOpen, X } from "lucide-react";

import { Button } from "@/shared/components/common/Button.jsx";
import { useToast } from "@/shared/components/common/Toast.jsx";
import { fromGeoJsonCoordinates, toLatLng } from "@/shared/lib/maps/mapGeometry.js";
import { submitUnloading, uploadUnloadingPhoto } from "./services/tripsService.js";

const inputClass =
  "mt-1 h-10 w-full rounded-[6px] border border-input bg-background px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:bg-secondary";

// The server applies the record asynchronously (HTTP 202); refetch the trip after this long.
const REFRESH_AFTER_MS = 1500;

function dealerPosition(trip) {
  return (
    fromGeoJsonCoordinates(trip.dealer?.location?.coordinates) ??
    fromGeoJsonCoordinates(trip.dc?.snapshot?.dealer?.location?.coordinates) ??
    fromGeoJsonCoordinates(trip.approvedRoute?.to?.location?.coordinates)
  );
}

/** Why an unloading can't be recorded yet (the same rules the driver app follows), or null. */
function blockedReason(trip, remaining) {
  if (trip.status !== "active") return "This trip is closed.";
  if (!trip.dcId && !trip.dc) return "A delivery challan is not attached to this trip yet.";
  if (!trip.enteredDealerLocation) return "Unloading can be recorded after the truck enters the dealer location.";
  if (remaining == null) return "The remaining bag count is not available for this trip yet.";
  if (remaining <= 0) return "All bags are unloaded.";
  return null;
}

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

const coordinate = (value) => (value == null ? "" : String(Number(value).toFixed(6)));

/**
 * Unloading tab: the admin records an unloading on the driver's behalf, with the same
 * fields as the driver app (bags unloaded, photo, location). The photo is uploaded first,
 * like the driver app does, and its URL is sent with the unloading.
 */
export function UnloadingEntryTab({ trip, currentLocation, onSubmitted }) {
  const toast = useToast();
  const remaining = trip.bagCount != null && Number.isFinite(Number(trip.bagCount)) ? Number(trip.bagCount) : null;
  const blocked = blockedReason(trip, remaining);
  const truckPosition = toLatLng(currentLocation);
  const dealer = dealerPosition(trip);

  const [bags, setBags] = useState("");
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [busyLabel, setBusyLabel] = useState("");
  const fileInput = useRef(null);
  // The photo already uploaded, so retrying after a failed submit doesn't upload it twice.
  const uploaded = useRef(null);

  useEffect(() => {
    if (!photo) return setPreview("");
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const choosePhoto = (file) => {
    if (fileInput.current) fileInput.current.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file (JPG, PNG, …).");
    if (file.size > MAX_PHOTO_BYTES) return setError("The photo is larger than 10 MB. Choose a smaller one.");
    setPhoto(file);
    setError("");
  };
  const [lat, setLat] = useState(() => coordinate(truckPosition?.lat));
  const [lng, setLng] = useState(() => coordinate(truckPosition?.lng));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const usePosition = (position) => {
    setLat(coordinate(position.lat));
    setLng(coordinate(position.lng));
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy || blocked) return;
    const bagsUnloaded = Number(bags);
    const location = toLatLng({ lat: lat.trim(), lng: lng.trim() });
    if (!/^\d+$/.test(bags.trim()) || bagsUnloaded < 1) {
      return setError("Enter the number of bags unloaded (a whole number, at least 1).");
    }
    if (bagsUnloaded > remaining) {
      return setError(`Only ${remaining.toLocaleString("en-IN")} bags remain on this truck.`);
    }
    if (!photo) return setError("Add a photo of the unloading.");
    if (!location) return setError("Enter a valid latitude and longitude, or use one of the location buttons.");

    setBusy(true);
    setError("");
    try {
      if (uploaded.current?.file !== photo) {
        setBusyLabel("Uploading photo…");
        try {
          uploaded.current = { file: photo, url: await uploadUnloadingPhoto(photo) };
        } catch (uploadError) {
          throw new Error(`Couldn't upload the photo: ${uploadError?.message || "please try again."}`);
        }
      }
      setBusyLabel("Recording…");
      await submitUnloading(trip._id ?? trip.tripId, { bagsUnloaded, imageUrl: uploaded.current.url, location });
      toast.success(`${bagsUnloaded.toLocaleString("en-IN")} bags recorded. The trip updates in a moment.`);
      setBags("");
      setPhoto(null);
      uploaded.current = null;
      window.setTimeout(() => onSubmitted?.(), REFRESH_AFTER_MS);
    } catch (submitError) {
      setError(submitError?.message || "Couldn't record the unloading.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-3xl rounded-xl border border-border/70 bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-semibold">
            <PackageOpen className="size-4 text-accent" />
            Record an unloading
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Enter it on the driver's behalf. It is saved like the driver's own entry and shows in the driver app too.
          </p>
        </div>
        {remaining != null && (
          <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold tabular-nums">
            {remaining.toLocaleString("en-IN")} bags remaining
          </span>
        )}
      </div>

      {blocked && (
        <p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          {blocked}
        </p>
      )}

      <fieldset disabled={Boolean(blocked) || busy} className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Bags unloaded
          <input
            className={inputClass}
            type="number"
            min="1"
            max={remaining ?? undefined}
            step="1"
            inputMode="numeric"
            value={bags}
            onChange={(event) => {
              setBags(event.target.value);
              setError("");
            }}
            required
          />
        </label>
        <div className="text-sm font-medium">
          Unloading photo
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(event) => choosePhoto(event.target.files?.[0])}
          />
          {photo ? (
            <div className="mt-1 flex items-center gap-3 rounded-[6px] border border-input bg-background p-2">
              <img src={preview} alt="Unloading photo preview" className="size-14 shrink-0 rounded object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{photo.name}</p>
                <p className="text-xs font-normal text-muted-foreground">
                  {(photo.size / 1024 / 1024).toLocaleString("en-IN", { maximumFractionDigits: 1 })} MB ·{" "}
                  <button type="button" className="font-medium text-accent hover:underline" onClick={() => fileInput.current?.click()}>
                    Change
                  </button>
                </p>
              </div>
              <button
                type="button"
                aria-label="Remove photo"
                className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => setPhoto(null)}
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                choosePhoto(event.dataTransfer.files?.[0]);
              }}
              className="mt-1 flex h-[72px] w-full items-center justify-center gap-2 rounded-[6px] border border-dashed border-input bg-background text-sm font-normal text-muted-foreground transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:bg-secondary disabled:hover:border-input disabled:hover:text-muted-foreground"
            >
              <Camera className="size-4" />
              Upload photo
            </button>
          )}
        </div>

        <div className="sm:col-span-2">
          <p className="text-sm font-medium">Unloading location</p>
          <div className="mt-1 grid gap-3 sm:grid-cols-2">
            <label className="block text-xs text-muted-foreground">
              Latitude
              <input className={inputClass} inputMode="decimal" value={lat} onChange={(event) => setLat(event.target.value)} />
            </label>
            <label className="block text-xs text-muted-foreground">
              Longitude
              <input className={inputClass} inputMode="decimal" value={lng} onChange={(event) => setLng(event.target.value)} />
            </label>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" variant="secondary" disabled={!truckPosition} onClick={() => usePosition(truckPosition)}>
              <Crosshair />
              Truck's live location
            </Button>
            <Button type="button" variant="secondary" disabled={!dealer} onClick={() => usePosition(dealer)}>
              <MapPin />
              Dealer location
            </Button>
          </div>
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="mt-5 flex justify-end border-t border-border pt-4">
        <Button type="submit" loading={busy} disabled={Boolean(blocked)}>
          {busy && busyLabel ? busyLabel : "Record unloading"}
        </Button>
      </div>
    </form>
  );
}
