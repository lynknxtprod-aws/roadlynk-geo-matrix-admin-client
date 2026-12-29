import { useMemo } from "react";
import { CalendarDays, RefreshCw, X } from "lucide-react";
import { SearchableSelect } from "@/shared/components/common/SearchableSelect.jsx";
import { normalizeRange, todayIst } from "../dcs.dateRange.js";

/** A DC page starts with no client, factory or truck. */
export const EMPTY_DC_FILTERS = { clientId: "", factoryId: "", truckNumber: "" };

export const hasDcFilters = (filters) =>
  Boolean(filters.clientId || filters.factoryId || filters.truckNumber);

function Chip({ label, value, onRemove }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-3 pr-1.5 text-xs text-slate-600 shadow-sm">
      <span className="text-slate-400">{label}:</span>
      <span className="truncate font-semibold text-slate-800">{value}</span>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label} filter`}
          className="grid size-5 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="size-3" />
        </button>
      ) : (
        <span className="w-1" />
      )}
    </span>
  );
}

function DateField({ label, value, min, max, onChange }) {
  return (
    <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
      {label}
      <input
        type="date"
        required
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 rounded-[6px] border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
      />
    </label>
  );
}

/**
 * Start and end date of the DC list ("created between"). Both always have a value:
 * an emptied day goes back to what it was, no day can be after today, and from stays
 * on or before to.
 */
export function DcDateRangePicker({ range, onChange }) {
  const today = todayIst();
  const changeDay = (end, value) =>
    onChange(normalizeRange({ ...range, [end]: value }, range, today));

  return (
    <div
      role="group"
      aria-label="Created between"
      className="flex flex-wrap items-center gap-3 rounded-[6px] border border-slate-200 bg-white px-3 py-2 shadow-sm"
    >
      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
        <CalendarDays className="size-4" />
        Created
      </span>
      <DateField
        label="From"
        value={range.from}
        max={range.to}
        onChange={(value) => changeDay("from", value)}
      />
      <DateField
        label="To"
        value={range.to}
        min={range.from}
        max={today}
        onChange={(value) => changeDay("to", value)}
      />
    </div>
  );
}

/**
 * Client, factory and truck filters for the DC list (all optional). Options come from
 * GET /dcs/filters. The date range is DcDateRangePicker, in the page header.
 */
export function DcFilters({
  filters,
  onFiltersChange,
  options,
  optionsLoading,
  optionsError,
  onRetryOptions,
}) {
  const clients = useMemo(() => options?.clients ?? [], [options]);
  const truckNumbers = options?.truckNumbers ?? [];
  const selectedClient = clients.find((client) => client.clientId === filters.clientId);

  // With a client chosen, only its factories; otherwise every factory, labelled with its client.
  const factoryOptions = useMemo(() => {
    const source = selectedClient ? [selectedClient] : clients;
    return source.flatMap((client) =>
      client.factories.map((factory) => ({
        value: factory.factoryId,
        label: factory.factoryName,
        description: selectedClient ? factory.factoryCode || "" : client.clientName,
      })),
    );
  }, [clients, selectedClient]);
  const factoryName = clients
    .flatMap((client) => client.factories)
    .find((factory) => factory.factoryId === filters.factoryId)?.factoryName;

  const setFilter = (key, value) => {
    const next = { ...filters, [key]: value };
    // A factory that doesn't belong to the newly chosen client no longer applies.
    if (key === "clientId" && value && filters.factoryId) {
      const client = clients.find((item) => item.clientId === value);
      if (!client?.factories.some((factory) => factory.factoryId === filters.factoryId))
        next.factoryId = "";
    }
    onFiltersChange(next);
  };

  const disabled = optionsLoading || Boolean(optionsError);

  return (
    <div className="mb-4 space-y-3 rounded-[6px] border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      {/* Optional filters. */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
        <SearchableSelect
          name="dc-client"
          value={filters.clientId}
          onChange={(value) => setFilter("clientId", value)}
          placeholder={optionsLoading ? "Loading clients…" : "All clients"}
          searchPlaceholder="Find client…"
          emptyLabel="No clients found."
          disabled={disabled}
          options={[
            { value: "", label: "All clients" },
            ...clients.map((client) => ({
              value: client.clientId,
              label: client.clientName,
              description: client.clientCode || "",
            })),
          ]}
        />
        <SearchableSelect
          name="dc-factory"
          value={filters.factoryId}
          onChange={(value) => setFilter("factoryId", value)}
          placeholder={optionsLoading ? "Loading factories…" : "All factories"}
          searchPlaceholder="Find factory…"
          emptyLabel={selectedClient ? "This client has no factories." : "No factories found."}
          disabled={disabled}
          options={[
            {
              value: "",
              label: selectedClient
                ? `All ${selectedClient.clientName} factories`
                : "All factories",
            },
            ...factoryOptions,
          ]}
        />
        <SearchableSelect
          name="dc-truck"
          value={filters.truckNumber}
          onChange={(value) => setFilter("truckNumber", value)}
          placeholder={optionsLoading ? "Loading trucks…" : "All trucks"}
          searchPlaceholder="Find truck…"
          emptyLabel="No trucks found."
          disabled={disabled}
          options={[
            { value: "", label: "All trucks" },
            ...truckNumbers.map((number) => ({ value: number, label: number })),
          ]}
        />
        <button
          type="button"
          onClick={() => onFiltersChange(EMPTY_DC_FILTERS)}
          disabled={!hasDcFilters(filters)}
          className="h-10 rounded-[6px] border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Clear filters
        </button>
      </div>

      {optionsError && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-xs text-destructive">
          Couldn’t load client, factory and truck filters: {optionsError.message}
          <button
            type="button"
            onClick={onRetryOptions}
            className="inline-flex items-center gap-1 font-semibold underline"
          >
            <RefreshCw className="size-3" />
            Retry
          </button>
        </p>
      )}

      {/* The filters in use, each removable. */}
      {hasDcFilters(filters) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          {filters.clientId && (
            <Chip
              label="Client"
              value={selectedClient?.clientName ?? "Selected client"}
              onRemove={() => setFilter("clientId", "")}
            />
          )}
          {filters.factoryId && (
            <Chip
              label="Factory"
              value={factoryName ?? "Selected factory"}
              onRemove={() => setFilter("factoryId", "")}
            />
          )}
          {filters.truckNumber && (
            <Chip
              label="Truck"
              value={filters.truckNumber}
              onRemove={() => setFilter("truckNumber", "")}
            />
          )}
        </div>
      )}
    </div>
  );
}
