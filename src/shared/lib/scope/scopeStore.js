import { useSyncExternalStore } from "react";
import useSWR from "swr";

/**
 * "Where am I" store: the companies, clients, factories, dealers and lanes this tab has already loaded.
 *
 * The API services put every record they load in here (see `remember`). Pages that only need to
 * know *which* company or client they are in (breadcrumb, sidebar, client header, dealer zone
 * radius) read it with `useScopedRecord`, which calls the API only when the record isn't known yet,
 * e.g. a link opened in a new tab. Kept in sessionStorage, so a refresh doesn't fetch them again.
 */

const STORAGE_KEY = "roadlynk-scope";

// What is kept per kind: just enough for names and headers (factory zones etc. stay with their page).
const PICK = {
  companies: ["_id", "companyName", "companyCode"],
  clients: null, // the whole client: the client header shows contact, address and zone radius
  factories: ["_id", "factoryName", "factoryCode"],
  dealers: ["_id", "dealerName", "dealerCode"],
  lanes: ["_id", "from", "to"],
};

function load() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

let state = load();
const listeners = new Set();

function pick(kind, record) {
  if (kind === "lanes") return { _id: record._id, from: { name: record.from?.name }, to: { name: record.to?.name } };
  const fields = PICK[kind];
  return fields ? Object.fromEntries(fields.filter((field) => field in record).map((field) => [field, record[field]])) : record;
}

/** Store one record or a list of records of a kind ("companies" | "clients" | "factories" | "dealers" | "lanes"). */
export function remember(kind, records) {
  const list = (Array.isArray(records) ? records : [records]).filter((record) => record?._id);
  if (!list.length) return;
  const current = state[kind] ?? {};
  let next = null;
  for (const record of list) {
    const value = pick(kind, record);
    if (JSON.stringify(current[record._id]) === JSON.stringify(value)) continue;
    next ??= { ...current };
    next[record._id] = value;
  }
  if (!next) return;
  state = { ...state, [kind]: next };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the store still works for this page load.
  }
  listeners.forEach((listener) => listener());
}

/** Forget everything, e.g. on logout. */
export function clearScope() {
  state = {};
  sessionStorage.removeItem(STORAGE_KEY);
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The stored record, or null. Never calls the API. */
export function useRemembered(kind, id) {
  return useSyncExternalStore(subscribe, () => (id ? state[kind]?.[id] ?? null : null));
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
