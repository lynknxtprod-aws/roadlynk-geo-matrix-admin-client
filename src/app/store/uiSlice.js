import { createSlice } from "@reduxjs/toolkit";

/** Small view choices that used to live in the URL (e.g. `?tab=map`). */
const uiSlice = createSlice({
  name: "ui",
  initialState: { tripTab: null },
  reducers: {
    setTripTab(state, { payload }) {
      state.tripTab = payload;
    },
  },
});

export const { setTripTab } = uiSlice.actions;
export const uiReducer = uiSlice.reducer;
