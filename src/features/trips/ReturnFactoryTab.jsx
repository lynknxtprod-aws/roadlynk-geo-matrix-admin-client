import { useMemo, useState } from "react";
import useSWR from "swr";
import { Factory, Info, Lock, MapPin, RefreshCw, Save } from "lucide-react";

import { Button } from "@/shared/components/common/Button.jsx";
import { SearchableSelect } from "@/shared/components/common/SearchableSelect.jsx";
import { useToast } from "@/shared/components/common/Toast.jsx";
import { getDcFilterOptions } from "@/features/dcs/dcs.api.js";
import { updateReturnFactory } from "./services/tripsService.js";

const idOf = (value) => (value == null ? null : String(value?._id ?? value?.$oid ?? value));

/**
 * The return factory from either server shape: the War Room snapshot
 * ({ factoryId, factoryName, distanceMeters }) or the trip document / PATCH response
 * ({ _id, factoryName, distanceMeters }).
 */
function readReturnTrip(value) {
  if (!value || typeof value !== "object") return null;
  const factoryId = idOf(value.factoryId ?? value._id);
  if (!factoryId) return null;
  const meters = Number(value.distanceMeters);
  return {
    factoryId,
    clientId: idOf(value.clientId),
    factoryName: value.factoryName || "Factory",
    distanceKm: Number.isFinite(meters) ? meters / 1000 : null,
  };
}

const formatKm = (km) =>
  km == null ? "—" : `${km.toLocaleString("en-IN", { maximumFractionDigits: 1 })} km`;

/** Why the return factory can't be changed yet, or null when it can. */
function lockedReason(trip) {
  if (trip.unloadingCompleted === true) return null;
  if (!trip.dcId && !trip.dc) {
    return "A delivery challan isn't attached to this trip yet. You can choose the return factory once a DC is attached and every bag is unloaded at the dealer.";
  }
  const left = Number(trip.bagCount);
  if (Number.isFinite(left) && left > 0) {
    return `You can choose the return factory once unloading is completed. ${left.toLocaleString("en-IN")} ${left === 1 ? "bag is" : "bags are"} still on the truck.`;
  }
  return "You can choose the return factory once unloading is completed at the dealer.";
}

/**
 * Return factory tab: after unloading is completed, the admin can send the truck back to a
 * different factory. Saving calls PATCH …/return-factory; the server works out the km left
 * from the truck's latest GPS position and counts it down as the truck drives.
 */
export function ReturnFactoryTab({ trip, companyId, tripId }) {
  const toast = useToast();
  const locked = lockedReason(trip);
  // The answer of the last save, shown at once (live updates bring it a little later).
  const [saved, setSaved] = useState(null);
  const [clientId, setClientId] = useState("");
  const [factoryId, setFactoryId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const {
    data: options,
    error: optionsError,
    isLoading: optionsLoading,
    mutate: retryOptions,
  } = useSWR(["dc-filter-options", companyId], () => getDcFilterOptions(companyId), {
    revalidateIfStale: false,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  });

  // Only the server's returnTrip says where the truck returns to (set when unloading completes).
  const current = readReturnTrip(saved) ?? readReturnTrip(trip.returnTrip);

  const clients = useMemo(() => options?.clients ?? [], [options]);
  const clientOptions = useMemo(
    () =>
      clients.map((client) => ({
        value: client.clientId,
        label: client.clientName,
        description: [
          client.clientCode,
          `${client.factories?.length ?? 0} ${client.factories?.length === 1 ? "factory" : "factories"}`,
        ]
          .filter(Boolean)
          .join(" · "),
      })),
    [clients],
  );
  const chosenClient = clients.find((client) => String(client.clientId) === clientId) ?? null;
  // Only the chosen client's factories; the current return factory is marked.
  const factoryOptions = useMemo(
    () =>
      (chosenClient?.factories ?? []).map((factory) => ({
        value: factory.factoryId,
        label:
          String(factory.factoryId) === current?.factoryId
            ? `${factory.factoryName} (current)`
            : factory.factoryName,
        description: factory.factoryCode || undefined,
      })),
    [chosenClient, current?.factoryId],
  );
  const currentClientName =
    clients.find((client) => String(client.clientId) === current?.clientId)?.clientName ?? null;

  const sameAsCurrent = Boolean(factoryId) && factoryId === current?.factoryId;

  const submit = async (event) => {
    event.preventDefault();
    if (locked || busy) return;
    if (!factoryId) return setError("Choose the factory the truck should return to.");
    if (sameAsCurrent) return setError("The truck is already returning to this factory.");
    setBusy(true);
    setError("");
    try {
      const response = await updateReturnFactory(companyId, tripId || trip._id, factoryId);
      const next = response?.returnTrip ?? response?.data?.returnTrip ?? null;
      setSaved(next);
      setClientId("");
      setFactoryId("");
      const read = readReturnTrip(next);
      toast.success(
        read
          ? `Return factory set to ${read.factoryName}. ${formatKm(read.distanceKm)} to go.`
          : "Return factory updated.",
      );
    } catch (err) {
      setError(err?.message || "Could not update the return factory. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-3xl rounded-xl border border-border/70 bg-card p-5 shadow-sm">
      <div className="border-b border-border pb-4">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold">
          <Factory className="size-4 text-accent" />
          Return factory
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Choose where the truck goes after unloading. The distance is worked out from the truck's latest GPS
          position and counts down as it drives.
        </p>
      </div>

      {/* Where the truck is heading now. */}
      <div className="mt-4 rounded-lg border border-border bg-secondary/50 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Returning to</p>
        {current ? (
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <MapPin className="size-4 shrink-0 text-green-600" />
                <span className="truncate">{current.factoryName}</span>
              </p>
              {currentClientName && <p className="mt-1 pl-5 text-xs text-muted-foreground">{currentClientName}</p>}
            </div>
            <div className="text-right">
              <p className="font-display text-xl font-bold tabular-nums">{formatKm(current.distanceKm)}</p>
              <p className="text-[11px] text-muted-foreground">left to the factory</p>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            {trip.unloadingCompleted
              ? "Waiting for the server to set the return factory and its distance. It shows here once the next trip update arrives."
              : `Not set yet. The truck is still on its way to the dealer${trip.factory?.factoryName ? `; it started from ${trip.factory.factoryName}` : ""}.`}
          </p>
        )}
      </div>

      {locked && (
        <p role="status" className="mt-4 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          {locked}
        </p>
      )}

      <fieldset disabled={Boolean(locked) || busy} className="mt-4 disabled:opacity-60">
        <legend className="text-sm font-medium">{current ? "Change the return factory" : "Return factory"}</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="return-client" className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <span className="flex size-5 items-center justify-center rounded-full bg-secondary text-[11px] text-foreground">1</span>
              Client
            </label>
            <SearchableSelect
              name="return-client"
              options={clientOptions}
              value={clientId}
              onChange={(value) => {
                setClientId(value ? String(value) : "");
                // A factory belongs to one client: choosing another client starts the factory over.
                setFactoryId("");
                setError("");
              }}
              placeholder={optionsLoading ? "Loading clients…" : "Choose a client"}
              searchPlaceholder="Search clients…"
              emptyLabel="No clients found."
              disabled={Boolean(locked) || busy || optionsLoading || Boolean(optionsError)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="return-factory" className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <span className="flex size-5 items-center justify-center rounded-full bg-secondary text-[11px] text-foreground">2</span>
              Factory
            </label>
            <SearchableSelect
              name="return-factory"
              options={factoryOptions}
              value={factoryId}
              onChange={(value) => {
                setFactoryId(value ? String(value) : "");
                setError("");
              }}
              placeholder={chosenClient ? "Choose a factory" : "Choose a client first"}
              searchPlaceholder="Search by factory or code…"
              emptyLabel={chosenClient ? `${chosenClient.clientName} has no factories.` : "Choose a client first."}
              disabled={Boolean(locked) || busy || !chosenClient}
            />
          </div>
        </div>
        {optionsError ? (
          <p className="mt-2 flex items-center gap-2 text-xs text-red-600">
            Could not load the clients and factories.
            <button
              type="button"
              onClick={() => void retryOptions()}
              className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline"
            >
              <RefreshCw className="size-3" /> Retry
            </button>
          </p>
        ) : (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            {locked
              ? "This opens once every bag is unloaded."
              : chosenClient
                ? "The trip still closes when the truck enters a factory."
                : "Choose the client first; the factory list then shows that client's factories."}
          </p>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </p>
      )}

      <div className="mt-5 flex justify-end border-t border-border pt-4">
        <Button type="submit" disabled={Boolean(locked) || busy || !factoryId || sameAsCurrent}>
          <Save className="size-4" />
          {busy ? "Updating…" : "Update return factory"}
        </Button>
      </div>
    </form>
  );
}
