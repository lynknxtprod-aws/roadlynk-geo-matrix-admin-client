import { useMemo, useState } from "react";
import useSWR from "swr";
import { Eye, FileText, Plus, RotateCcw, SearchX } from "lucide-react";
import { PATHS, ScopedLink, useGo, useScope } from "@/app/navigation.jsx";
import { DataList } from "@/shared/components/common/DataList.jsx";
import { listButton } from "@/shared/components/common/ListStates.jsx";
import { PageHeader } from "@/shared/components/common/PageHeader.jsx";
import { DcDateRangePicker, DcFilters, EMPTY_DC_FILTERS, hasDcFilters } from "./components/DcFilters.jsx";
import { getDcFilterOptions, getDcs } from "./dcs.api.js";
import { DC_STATUS_LABELS } from "./dcs.domain.js";
import { defaultDateRange, rangePhrase, rangeToQuery } from "./dcs.dateRange.js";

const SEARCH_FIELDS = [
  "dcNumber",
  (dc) => dc.client?.clientName,
  (dc) => dc.factory?.factoryName,
  (dc) => dc.dealer?.dealerName,
  (dc) => dc.truck?.truckNumber,
  (dc) => dc.driver?.driverName,
];
const NOUN = { one: "delivery challan", many: "delivery challans" };
const STATUS_TONE = { voided: "bg-slate-100 text-slate-500", voiding: "bg-amber-50 text-amber-700", active: "bg-emerald-50 text-emerald-700" };

const COLUMNS = [
  {
    header: "Route",
    render: (dc) => (
      <span className="block truncate">
        {dc.factory?.factoryName || "—"} <span className="text-slate-400">→</span> {dc.dealer?.dealerName || "—"}
      </span>
    ),
  },
  {
    header: "Load",
    render: (dc) => (
      <span className="whitespace-nowrap tabular-nums">
        {Number(dc.tonnage).toLocaleString()} MT · {Number(dc.bags).toLocaleString()} bags
      </span>
    ),
  },
  { header: "Truck", render: (dc) => dc.truck?.truckNumber && <span className="font-mono text-[13px]">{dc.truck.truckNumber}</span> },
  {
    header: "Status",
    render: (dc) => (
      <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${STATUS_TONE[dc.status] ?? STATUS_TONE.active}`}>
        {DC_STATUS_LABELS[dc.status] || dc.status}
      </span>
    ),
  },
];

export function DcsPage() {
  const { companyId } = useScope();
  const go = useGo();
  // Every visit starts on one day, today (00:00 to 23:59:59 IST), with no other filter.
  const [range, setRange] = useState(defaultDateRange);
  const [filters, setFilters] = useState(EMPTY_DC_FILTERS);
  const [total, setTotal] = useState();

  // Filter options are fetched once per full page load and reused while moving around the app.
  const {
    data: filterOptions,
    error: filterOptionsError,
    isLoading: filterOptionsLoading,
    mutate: retryFilterOptions,
  } = useSWR(["dc-filter-options", companyId], () => getDcFilterOptions(companyId), {
    revalidateIfStale: false,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  });

  const query = useMemo(() => ({ ...rangeToQuery(range), ...filters }), [range, filters]);
  const queryKey = JSON.stringify(query);
  const scopeOf = (dc) => ({ dcId: dc._id });
  const filtered = hasDcFilters(filters);
  const createButton = (
    <button type="button" onClick={() => go(PATHS.dcNew)} className={listButton.add}>
      <Plus className="size-4" strokeWidth={2.5} />
      Create DC
    </button>
  );

  return (
    <section className="mx-auto max-w-7xl">
      <PageHeader
        title="Delivery challans"
        description={`Delivery challans created ${rangePhrase(range)}`}
        count={total}
        countLabel="found"
      >
        <DcDateRangePicker range={range} onChange={setRange} />
      </PageHeader>
      <DcFilters
        filters={filters}
        onFiltersChange={setFilters}
        options={filterOptions}
        optionsLoading={filterOptionsLoading}
        optionsError={filterOptionsError}
        onRetryOptions={() => retryFilterOptions()}
      />
      <DataList
        swrKey={(page, limit) => ["dcs", companyId, page, limit, queryKey]}
        fetchPage={(page, limit) => getDcs(companyId, { page, limit, ...query })}
        itemsKey="dcs"
        searchFields={SEARCH_FIELDS}
        searchPlaceholder="Search this page by DC, route, truck or driver..."
        noun={NOUN}
        icon={FileText}
        emptyDescription="Create a DC before dispatching a truck."
        onAdd={() => go(PATHS.dcNew)}
        addLabel="Create DC"
        onTotal={setTotal}
        resetKey={queryKey}
        emptyState={
          filtered
            ? {
                icon: SearchX,
                title: "No DCs match these filters",
                description: `Nothing was created ${rangePhrase(range)} for the chosen client, factory or truck.`,
                action: (
                  <button type="button" className={listButton.secondary} onClick={() => setFilters(EMPTY_DC_FILTERS)}>
                    <RotateCcw className="size-3.5" />
                    Clear filters
                  </button>
                ),
              }
            : {
                title: `No DCs created ${rangePhrase(range)}`,
                description: "Pick other dates at the top right, or create a DC.",
                action: createButton,
              }
        }
        primary={(dc) => ({ title: dc.dcNumber, href: PATHS.dc, scope: scopeOf(dc), subtitle: dc.client?.clientName })}
        columns={COLUMNS}
        onOpen={(dc) => go(PATHS.dc, scopeOf(dc))}
        action={(dc) => (
          <ScopedLink to={PATHS.dc} scope={scopeOf(dc)} className={listButton.view} aria-label={`View ${dc.dcNumber}`}>
            <Eye className="size-3.5" />
            View
          </ScopedLink>
        )}
      />
    </section>
  );
}
