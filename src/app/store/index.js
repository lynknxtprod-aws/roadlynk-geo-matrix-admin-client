import { combineReducers, configureStore, createAction } from "@reduxjs/toolkit";
import {
  FLUSH,
  PAUSE,
  PERSIST,
  persistReducer,
  persistStore,
  PURGE,
  REGISTER,
  REHYDRATE,
} from "redux-persist";
import storage from "redux-persist/lib/storage";

import { scopeReducer } from "./scopeSlice.js";
import { recordsReducer } from "./recordsSlice.js";
import { uiReducer } from "./uiSlice.js";

/** Clears every slice back to its initial state (logout, or a new login). */
export const resetSession = createAction("session/reset");

const appReducer = combineReducers({
  scope: scopeReducer,
  records: recordsReducer,
  ui: uiReducer,
});

const rootReducer = (state, action) =>
  appReducer(action.type === resetSession.type ? undefined : state, action);

const persistedReducer = persistReducer(
  { key: "roadlynk-admin", version: 1, storage, whitelist: ["scope", "records", "ui"] },
  rootReducer,
);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      // redux-persist's own actions carry functions; they are safe to ignore.
      serializableCheck: { ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER] },
    }),
});

export const persistor = persistStore(store);

/** Forget everything this browser stored for the signed-in admin. */
export function clearSessionData() {
  store.dispatch(resetSession());
  return persistor.purge();
}
