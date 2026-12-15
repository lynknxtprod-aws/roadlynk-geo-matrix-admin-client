import { createSlice } from "@reduxjs/toolkit";

/**
 * Which records the admin is working in: the selected company, client, factory and so on.
 * Pages read these instead of URL parameters, so the address bar shows only the page.
 */
const initialState = {
  companyId: null,
  clientId: null,
  factoryId: null,
  dealerId: null,
  laneId: null,
  truckId: null,
  tripId: null,
  dcId: null,
};

// Selecting a record clears what was selected inside it (a new company clears its client, …).
// Keys are applied in this order, so one update can set a parent and its child together.
const ORDER = ["companyId", "clientId", "factoryId", "dealerId", "laneId", "truckId", "tripId", "dcId"];
const CHILDREN = {
  companyId: ["clientId", "factoryId", "dealerId", "laneId", "truckId", "tripId", "dcId"],
  clientId: ["factoryId", "dealerId", "laneId"],
  truckId: ["tripId"],
};

const scopeSlice = createSlice({
  name: "scope",
  initialState,
  reducers: {
    /** Set some ids, e.g. `setScope({ clientId })`. Ids that change clear their children. */
    setScope(state, { payload }) {
      for (const key of ORDER) {
        if (!Object.hasOwn(payload, key)) continue;
        const value = payload[key] == null ? null : String(payload[key]);
        if (state[key] === value) continue;
        state[key] = value;
        for (const child of CHILDREN[key] ?? []) state[child] = null;
      }
    },
  },
});

export const { setScope } = scopeSlice.actions;
export const scopeReducer = scopeSlice.reducer;
export const SCOPE_KEYS = ORDER;
