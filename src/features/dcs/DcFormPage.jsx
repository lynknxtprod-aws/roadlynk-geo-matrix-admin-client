import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  ArrowLeft,
  Factory,
  MapPin,
  Store,
  Truck,
  UserRound,
  Weight,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "../../components/ui/Button.jsx";
import { SearchableSelect } from "../../components/ui/SearchableSelect.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { getClients } from "../clients/clients.api.js";
import { getFactories } from "../factories/factories.api.js";
import { getDealers } from "../dealers/dealers.api.js";
import { getTrucks } from "../trucks/trucks.api.js";
import { getDrivers } from "../drivers/drivers.api.js";
import { createDc } from "./dcs.api.js";
import { dcApiErrorMessage, tonnageToBags } from "./dcs.domain.js";

const inputClass =
  "mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/15";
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
  const {
    data: factories = [],
    error: factoriesError,
    isLoading: factoriesLoading,
  } = useSWR(
    values.clientId
      ? ["dc-create-factories", companyId, values.clientId]
      : null,
    ([, id, clientId]) =>
      getAllPages(
        (page) => getFactories(id, clientId, { page, limit: 100 }),
        "factories",
      ),
  );
  const {
    data: dealers = [],
    error: dealersError,
    isLoading: dealersLoading,
  } = useSWR(
    values.clientId ? ["dc-create-dealers", companyId, values.clientId] : null,
    ([, id, clientId]) =>
      getAllPages(
        (page) => getDealers(id, clientId, { page, limit: 100 }),
        "dealers",
      ),
  );

  const optionsError =
    clientsError ||
    trucksError ||
    driversError ||
    factoriesError ||
    dealersError;
  const optionsLoading =
    clientsLoading ||
    trucksLoading ||
    driversLoading ||
    (Boolean(values.clientId) && (factoriesLoading || dealersLoading));
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setFormError("");
    const tonnage = Number(values.tonnage);
    const bags = Number(values.bags);
    if (
      !values.truckId ||
      !values.driverId ||
      !values.clientId ||
      !values.factoryId ||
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
        clientId: values.clientId,
        factoryId: values.factoryId,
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
        <Link
          to={`${companyPath(companyId)}/dc`}
          aria-label="Back to delivery challans"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-input bg-background shadow-sm hover:bg-secondary"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Create delivery challan
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Select the dispatch references and enter the load quantities.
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
              <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
                <SelectField
                  label="Client"
                  icon={Store}
                  value={values.clientId}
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
                  placeholder="Select client"
                />
                <SelectField
                  label="Factory"
                  icon={Factory}
                  value={values.factoryId}
                  onChange={(value) => update("factoryId", value)}
                  options={factories.map((item) => ({
                    value: item._id,
                    label: `${item.factoryName}${item.factoryCode ? ` (${item.factoryCode})` : ""}`,
                  }))}
                  placeholder={
                    values.clientId ? "Select factory" : "Select client first"
                  }
                  disabled={!values.clientId || factoriesLoading}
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
                    values.clientId ? "Select dealer" : "Select client first"
                  }
                  disabled={!values.clientId || dealersLoading}
                />
                <SelectField
                  label="Truck"
                  icon={Truck}
                  value={values.truckId}
                  onChange={(value) => update("truckId", value)}
                  options={trucks.map((item) => ({
                    value: item._id,
                    label: `${item.truckNumber}${item.truckProvider ? ` · ${item.truckProvider}` : ""}`,
                  }))}
                  placeholder="Select truck"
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
              {values.clientId &&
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
            disabled={optionsLoading || Boolean(optionsError)}
          >
            Create DC
          </Button>
        </div>
      </div>
    </form>
  );
}
