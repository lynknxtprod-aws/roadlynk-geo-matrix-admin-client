import { useSelector } from "react-redux";
import useSWR from "swr";

import { store } from "@/app/store/index.js";
import { rememberRecords } from "@/app/store/recordsSlice.js";

/**
 * "Where am I" cache: the companies, clients, factories, dealers and lanes already loaded.
 *
 * The API services put every record they load in here (see `remember`). Pages that only need to
 * know *which* company or client they are in (breadcrumb, sidebar, client header, dealer zone
 * radius) read it with `useScopedRecord`, which calls the API only when the record isn't known yet.
 * Kept in the Redux `records` slice, persisted, and cleared on logout.
 */

// What is kept per kind: just enough for names and headers (factory zones etc. stay with their page).
const PICK = {
  companies: ["_id", "companyName", "companyCode"],
  clients: null, // the whole client: the client header shows contact, address and zone radius
  factories: ["_id", "factoryName", "factoryCode"],
  dealers: ["_id", "dealerName", "dealerCode"],
  lanes: ["_id", "from", "to"],
};

function pick(kind, record) {
  if (kind === "lanes") return { _id: record._id, from: { name: record.from?.name }, to: { name: record.to?.name } };
  const fields = PICK[kind];
  return fields ? Object.fromEntries(fields.filter((field) => field in record).map((field) => [field, record[field]])) : record;
}

/** Store one record or a list of records of a kind ("companies" | "clients" | "factories" | "dealers" | "lanes"). */
export function remember(kind, records) {
  const current = store.getState().records[kind] ?? {};
  const changed = (Array.isArray(records) ? records : [records])
    .filter((record) => record?._id)
    .map((record) => pick(kind, record))
    .filter((record) => JSON.stringify(current[record._id]) !== JSON.stringify(record));
  if (changed.length) store.dispatch(rememberRecords({ kind, records: changed }));
}

/** The stored record, or null. Never calls the API. */
export function useRemembered(kind, id) {
  return useSelector((state) => (id ? state.records[kind]?.[id] ?? null : null));
}

/**
 * The stored record; fetched (once, through SWR `key`) only when it isn't stored yet.
 * `fetcher` must go through a service that calls `remember`, so later reads come from the store.
 */
export function useScopedRecord(kind, id, key, fetcher) {
  const known = useRemembered(kind, id);
  const { data, error, isLoading, mutate } = useSWR(id && !known ? key : null, fetcher);
  return {
    data: known ?? data,
    error: known ? undefined : error,
    isLoading: !known && Boolean(id) && isLoading,
    mutate,
  };
}
