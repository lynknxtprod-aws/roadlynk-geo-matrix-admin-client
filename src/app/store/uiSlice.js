import { createSlice } from "@reduxjs/toolkit";

/** Small view choices that used to live in the URL (e.g. `?tab=map`). */
const uiSlice = createSlice({
  name: "ui",
  initialState: { tripTab: null, warRoomCompanyId: "", warRoomView: "split" },
  reducers: {
    setTripTab(state, { payload }) {
      state.tripTab = payload;
    },
    /** War Room company filter; "" means all companies. Kept across visits and reloads. */
    setWarRoomCompanyId(state, { payload }) {
      state.warRoomCompanyId = payload || "";
    },
    /** War Room view: "split", "dealer", "factory" or "map". */
    setWarRoomView(state, { payload }) {
      state.warRoomView = payload || "split";
    },
  },
});

export const { setTripTab, setWarRoomCompanyId, setWarRoomView } = uiSlice.actions;
export const uiReducer = uiSlice.reducer;
