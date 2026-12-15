import { createSlice } from "@reduxjs/toolkit";

/**
 * The companies, clients, factories, dealers and lanes already loaded, by kind and id: just
 * enough for names and headers (breadcrumb, sidebar, client header). See shared/lib/scope/scopeStore.js.
 */
const recordsSlice = createSlice({
  name: "records",
  initialState: {},
  reducers: {
    /** `{ kind, records }`: records already trimmed to what is kept. */
    rememberRecords(state, { payload: { kind, records } }) {
      state[kind] ??= {};
      for (const record of records) state[kind][record._id] = record;
    },
  },
});

export const { rememberRecords } = recordsSlice.actions;
export const recordsReducer = recordsSlice.reducer;
