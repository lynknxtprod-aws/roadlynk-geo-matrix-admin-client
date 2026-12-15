import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  Factory,
  MapPin,
  Store,
  Truck,
  UserRound,
  Weight,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/shared/components/common/Button.jsx";
import { SearchableSelect } from "@/shared/components/common/SearchableSelect.jsx";
import { useToast } from "@/shared/components/common/Toast.jsx";
import { getClients } from "@/features/clients";
import { getFactories } from "../factories/factories.api.js";
import { getDealers } from "../dealers/dealers.api.js";
import { getTrucks } from "@/features/trucks";
import { getActiveTripByTruckNumber } from "@/features/trips/services/tripsService.js";
import { getDrivers } from "../drivers/drivers.api.js";
import { createDc } from "./dcs.api.js";
import { dcApiErrorMessage, tonnageToBags } from "./dcs.domain.js";

const inputClass =
  "mt-1 h-10 w-full rounded-[6px] border border-input bg-background px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/15";
const companyPath = (id) => `/companies/${encodeURIComponent(id)}`;

async function getAllPages(fetchPage, key) {
  const first = await fetchPage(1);
  const rows = [...(first?.[key] || [])];
  const pages = first?.pagination?.totalPages || 1;
  for (let page = 2; page <= pages; page += 1) {
    const next = await fetchPage(page);
    rows.push(...(next?.[key] || []));
  }
  return rows;
}

function SelectField({
  label,
  icon: Icon,
  value,
  onChange,
  options,
  placeholder,
  disabled,
  required = true,
  hint,
}) {
  return (
    <label className="block min-w-0 text-sm font-medium">
      <span className="mb-2 flex items-center gap-2">
        <Icon className="size-4 text-muted-foreground" />
        {label}
      </span>
      <SearchableSelect
        value={value}
        onChange={onChange}
        options={options}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
      />
      <span className="mt-1 block min-h-4 text-xs font-normal text-muted-foreground">
        {hint || " "}
      </span>
    </label>
  );
}

/** Explains what the selected truck's active trip means for this DC. */
function ActiveTripNotice({ trip, error, prefilled, onRetry }) {
  const warning = "border-amber-200 bg-amber-50 text-amber-800";
  let tone = "border-border bg-secondary/40 text-muted-foreground";
  let message =
    "This truck has no active trip. Select the client and factory manually.";
  if (error) {
    tone = warning;
    message = `Couldn't check for an active trip: ${error.message} You can still select the client and factory manually.`;
  } else if (trip?.dcId) {
    tone = warning;
    message = `This truck's active trip at ${trip.factory.factoryName} already has ${trip.dcNumber || "a DC"}. A new DC won't be attached to that trip.`;
  } else if (trip && prefilled) {
    tone = "border-emerald-200 bg-emerald-50 text-emerald-800";
    message = `Active trip found at ${trip.factory.factoryName}. The client and factory are filled in from it.`;
  } else if (trip) {
    tone = warning;
    message = `This truck has an active trip at ${trip.factory.factoryName}, but its client couldn't be identified. Select that factory and its client manually.`;
  }
  return (
    <div role="status" className={`rounded-lg border p-3 text-xs ${tone}`}>
      {message}
      {error && (
        <button
          type="button"
          onClick={onRetry}
          className="ml-2 font-semibold underline"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function DcFormPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();
  const [values, setValues] = useState({
    truckId: "",
    driverId: "",
    clientId: "",
    factoryId: "",
    dealerId: "",
    tonnage: "",
    bags: "",
  });
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const update = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setFormError("");
  };

  const {
    data: clients = [],
    error: clientsError,
    isLoading: clientsLoading,
  } = useSWR(["dc-create-clients", companyId], ([, id]) =>
    getAllPages((page) => getClients(id, { page, limit: 100 }), "clients"),
  );
  const {
    data: trucks = [],
    error: trucksError,
    isLoading: trucksLoading,
  } = useSWR(["dc-create-trucks", companyId], ([, id]) =>
    getAllPages((page) => getTrucks(id, { page, limit: 100 }), "trucks"),
  );
  const {
    data: drivers = [],
    error: driversError,
    isLoading: driversLoading,
  } = useSWR(["dc-create-drivers", companyId], ([, id]) =>
    getAllPages((page) => getDrivers(id, { page, limit: 100 }), "drivers"),
  );

  // An active trip already fixes the factory (and so the client): the server
  // rejects a DC for any other factory, so those two fields come from the trip.
  const selectedTruck = trucks.find((item) => item._id === values.truckId);
  const {
    data: activeTrip,
    error: tripError,
    isValidating: tripLoading,
    mutate: reloadTrip,
  } = useSWR(
    selectedTruck ? ["dc-create-active-trip", selectedTruck.truckNumber] : null,
    ([, truckNumber]) => getActiveTripByTruckNumber(truckNumber),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
    },
  );
  const trip = !tripLoading && !tripError ? activeTrip : null;
  const tripClientId = trip?.factory?.clientId;
  const prefilled = clients.some((item) => item._id === tripClientId);
  const clientId = prefilled ? tripClientId : values.clientId;
  const factoryId = prefilled ? trip.factory._id : values.factoryId;
  const awaitingTruck = !values.truckId || tripLoading;

  const selectTruck = (truckId) => {
    if (truckId === values.truckId) return;
    setValues((current) => ({
      ...current,
      truckId,
      clientId: "",
      factoryId: "",
      dealerId: "",
    }));
    setFormError("");
  };
  const retryTrip = () => {
    setValues((current) => ({
      ...current,
      clientId: "",
      factoryId: "",
      dealerId: "",
    }));
    reloadTrip();
  };

  const {
    data: factories = [],
    error: factoriesError,
    isLoading: factoriesLoading,
  } = useSWR(
    clientId ? ["dc-create-factories", companyId, clientId] : null,
    ([, id, selectedClientId]) =>
      getAllPages(
        (page) => getFactories(id, selectedClientId, { page, limit: 100 }),
        "factories",
      ),
  );
  const {
    data: dealers = [],
    error: dealersError,
    isLoading: dealersLoading,
  } = useSWR(
    clientId ? ["dc-create-dealers", companyId, clientId] : null,
    ([, id, selectedClientId]) =>
      getAllPages(
        (page) => getDealers(id, selectedClientId, { page, limit: 100 }),
        "dealers",
      ),
  );

  const optionsError =
    clientsError ||
    trucksError ||
    driversError ||
    factoriesError ||
    dealersError;
  const optionsLoading = clientsLoading || trucksLoading || driversLoading;
  const dependentLoading = tripLoading || factoriesLoading || dealersLoading;
  const submit = async (event) => {
    event.preventDefault();
    if (busy || dependentLoading) return;
    setFormError("");
    const tonnage = Number(values.tonnage);
    const bags = Number(values.bags);
    if (
      !values.truckId ||
      !values.driverId ||
      !clientId ||
      !factoryId ||
      !values.dealerId
    )
      return setFormError(
        "Select a truck, driver, client, factory and dealer.",
      );
    if (
      !/^(?:\d+)(?:\.\d{1,3})?$/.test(values.tonnage.trim()) ||
      !Number.isFinite(tonnage) ||
      tonnage < 0.001 ||
      tonnage > 100
    )
      return setFormError(
        "Tonnage must be from 0.001 to 100 MT, with at most 3 decimal places.",
      );
    if (
      !/^\d+$/.test(values.bags.trim()) ||
      !Number.isInteger(bags) ||
      bags < 1 ||
      bags > 5000
    )
      return setFormError("Bags must be a whole number from 1 to 5,000.");
    setBusy(true);
    try {
      const dc = await createDc(companyId, {
        truckId: values.truckId,
        driverId: values.driverId,
        clientId,
        factoryId,
        dealerId: values.dealerId,
        tonnage,
        bags,
      });
      await mutateCache(
        (key) => Array.isArray(key) && key[0] === "dcs" && key[1] === companyId,
        undefined,
        { revalidate: true },
      );
      toast.success(`${dc.dcNumber || "Delivery challan"} created`);
      navigate(`${companyPath(companyId)}/dc/${encodeURIComponent(dc._id)}`);
    } catch (error) {
      setFormError(dcApiErrorMessage(error));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-center gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Create delivery challan
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Select the truck first. If it has an active trip, the client and
            factory are filled in for you.
          </p>
        </div>
      </div>
      <div className="rounded-xl border border-border/70 bg-card px-4 py-6 shadow-card sm:px-6">
        {optionsLoading ? (
          <div className="grid gap-4 sm:grid-cols-2" aria-busy="true">
            {[0, 1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-16 animate-pulse rounded-lg bg-secondary"
              />
            ))}
          </div>
        ) : optionsError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive"
          >
            Unable to load master data: {optionsError.message}
          </div>
        ) : (
          <>
            <section className="space-y-4">
              <div>
                <h2 className="font-display text-sm font-semibold uppercase tracking-[0.15em]">
                  Dispatch references
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  These selections are stored as snapshots and cannot be changed
                  after the DC is created.
                </p>
              </div>
              <SelectField
                label="Truck"
                icon={Truck}
                value={values.truckId}
                onChange={selectTruck}
                options={trucks.map((item) => ({
                  value: item._id,
                  label: `${item.truckNumber}${item.truckProvider ? ` · ${item.truckProvider}` : ""}`,
                }))}
                placeholder="Select truck"
                hint={tripLoading ? "Checking for an active trip…" : undefined}
              />
              {values.truckId && !tripLoading && (
                <ActiveTripNotice
                  trip={trip}
                  error={tripError}
                  prefilled={prefilled}
                  onRetry={retryTrip}
                />
              )}
              <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
                <SelectField
                  label="Client"
                  icon={Store}
                  value={clientId}
                  onChange={(value) =>
                    setValues((current) => ({
                      ...current,
                      clientId: value,
                      factoryId: "",
                      dealerId: "",
                    }))
                  }
                  options={clients.map((item) => ({
                    value: item._id,
                    label: `${item.clientName}${item.clientCode ? ` (${item.clientCode})` : ""}`,
                  }))}
                  placeholder={
                    values.truckId ? "Select client" : "Select truck first"
                  }
                  disabled={awaitingTruck || prefilled}
                  hint={prefilled ? "From the active trip" : undefined}
                />
                <SelectField
                  label="Factory"
                  icon={Factory}
                  value={factoryId}
                  onChange={(value) => update("factoryId", value)}
                  options={factories.map((item) => ({
                    value: item._id,
                    label: `${item.factoryName}${item.factoryCode ? ` (${item.factoryCode})` : ""}`,
                  }))}
                  placeholder={
                    clientId ? "Select factory" : "Select client first"
                  }
                  disabled={
                    awaitingTruck || prefilled || !clientId || factoriesLoading
                  }
                  hint={prefilled ? "From the active trip" : undefined}
                />
                <SelectField
                  label="Dealer"
                  icon={MapPin}
                  value={values.dealerId}
                  onChange={(value) => update("dealerId", value)}
                  options={dealers.map((item) => ({
                    value: item._id,
                    label: `${item.dealerName}${item.dealerCode ? ` (${item.dealerCode})` : ""}`,
                  }))}
                  placeholder={
                    clientId ? "Select dealer" : "Select client first"
                  }
                  disabled={awaitingTruck || !clientId || dealersLoading}
                />
                <SelectField
                  label="Driver"
                  icon={UserRound}
                  value={values.driverId}
                  onChange={(value) => update("driverId", value)}
                  options={drivers.map((item) => ({
                    value: item._id,
                    label: `${item.driverName}${item.mobileNumber ? ` · ${item.mobileNumber}` : ""}`,
                  }))}
                  placeholder="Select driver"
                />
              </div>
              {clientId &&
                !factoriesLoading &&
                !dealersLoading &&
                (!factories.length || !dealers.length) && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    This client needs at least one factory and one dealer before
                    a DC can be created.
                  </p>
                )}
            </section>
            <section className="mt-7 space-y-4 border-t border-border pt-6">
              <div>
                <h2 className="font-display text-sm font-semibold uppercase tracking-[0.15em]">
                  Load quantities
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Values must satisfy the backend validation rules.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  <span className="flex items-center gap-2">
                    <Weight className="size-4 text-muted-foreground" />
                    Tonnage (MT)
                  </span>
                  <input
                    className={inputClass}
                    type="number"
                    min="0.001"
                    max="100"
                    step="0.001"
                    inputMode="decimal"
                    value={values.tonnage}
                    onChange={(event) => {
                      const tonnage = event.target.value;
                      setValues((current) => ({
                        ...current,
                        tonnage,
                        bags: tonnageToBags(tonnage),
                      }));
                      setFormError("");
                    }}
                    required
                  />
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    0.001 to 100 MT · up to 3 decimal places
                  </span>
                </label>
                <label className="block text-sm font-medium">
                  Bags
                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    max="5000"
                    step="1"
                    inputMode="numeric"
                    value={values.bags}
                    readOnly
                    required
                  />
                  {/* <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    Calculated automatically at 20 bags per MT
                  </span> */}
                </label>
              </div>
            </section>
          </>
        )}
        {formError && (
          <div
            role="alert"
            className="mt-5 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
          >
            {formError}
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-border pt-5">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(`${companyPath(companyId)}/dc`)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            loading={busy}
            disabled={
              optionsLoading || dependentLoading || Boolean(optionsError)
            }
          >
            Create DC
          </Button>
        </div>
      </div>
    </form>
  );
}
