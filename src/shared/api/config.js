/**
 * API configuration
 * -----------------
 * Static settings shared by every HTTP client in the app.
 * Nothing in here talks to the network.
 */

export { API_BASE_URL } from "@/config/env.js";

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
