// Single place where the app reads Vite environment variables (.env, .env.local).

/**
 * Root URL prepended to every request path.
 *
 * - Empty by default: requests go to the same origin as the app
 *   (e.g. `/api/companies`). In development, Vite's proxy forwards `/api/*`
 *   to the backend (see vite.config.js → API_PROXY_TARGET).
 * - Set `VITE_API_BASE_URL` (e.g. `https://api.roadlynk.com`) to call the
 *   backend directly instead. That requires CORS to be enabled on the backend.
 *
 * A trailing slash is stripped so `${API_BASE_URL}/api/...` never becomes `//api`.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? "";
// Google's demo Map ID works for local development; set a real one in .env.local.
export const GOOGLE_MAPS_MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";

