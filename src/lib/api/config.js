/**
 * API configuration
 * -----------------
 * Static settings shared by every HTTP client in the app.
 * Nothing in here talks to the network.
 */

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
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);

/** Requests taking longer than this (ms) are aborted and reported as a network error. */
export const REQUEST_TIMEOUT_MS = 20_000;

/**
 * Authentication endpoints (from the "Authentication Flow" Postman collection).
 *
 * | Key     | Method | Body                                   | Response `data`                    |
 * |---------|--------|----------------------------------------|------------------------------------|
 * | login   | POST   | { mobileNumber, password, role }       | { accessToken, refreshToken }      |
 * | refresh | POST   | { refreshToken }                       | { accessToken, refreshToken }      |
 * | logout  | POST   | none (uses the Authorization header)   | none                               |
 */
export const AUTH_ENDPOINTS = {
  login: "/api/auth/login",
  refresh: "/api/auth/refresh-token",
  logout: "/api/auth/logout",
};

/**
 * Endpoints that must never trigger the "401 → refresh → retry" cycle:
 * - login:   a 401 here means wrong credentials, not an expired session.
 * - refresh: a 401 here means the refresh token itself is dead; retrying would loop.
 */
export const NO_REFRESH_ENDPOINTS = [AUTH_ENDPOINTS.login, AUTH_ENDPOINTS.refresh];
