/**
 * HTTP client
 * -----------
 * The single Axios instance every backend call goes through.
 *
 * Two interceptors wrap each request:
 *
 *   ┌─────────── request ───────────┐            ┌──────────── response ─────────────┐
 *   │ 1. JSON Content-Type          │  → server →│ 2xx  → pass through               │
 *   │ 2. Authorization: Bearer …    │            │ 401  → refresh tokens, retry once │
 *   └───────────────────────────────┘            │ else → throw ApiError             │
 *                                                └───────────────────────────────────┘
 */
import axios from "axios";
import { tokenStorage } from "@/shared/storage/tokenStorage.js";
import { API_BASE_URL, NO_REFRESH_ENDPOINTS, REQUEST_TIMEOUT_MS } from "./config.js";
import { ApiError, toApiError } from "./errors.js";
import { refreshTokens } from "./tokenRefresh.js";

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: { Accept: "application/json" },
});

/* ------------------------------------------------------------------ */
/* Request interceptor: runs before every request leaves the browser  */
/* ------------------------------------------------------------------ */

function prepareRequest(config) {
  // Send JSON bodies as JSON. File uploads (FormData) must keep the browser's
  // multipart Content-Type, which includes the boundary, so they are skipped.
  if (config.data && !(config.data instanceof FormData)) {
    config.headers["Content-Type"] = "application/json";
  }

  // Attach the current access token, unless the caller already set one explicitly.
  const token = tokenStorage.getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
}

http.interceptors.request.use(prepareRequest);

/* ------------------------------------------------------------------ */
/* Response interceptor: runs when a request fails                    */
/* ------------------------------------------------------------------ */

/**
 * Decide whether a failed request should be retried after a token refresh.
 * All of these must be true:
 *   - the server answered 401 Unauthorized (access token expired or invalid)
 *   - this request hasn't been retried already (prevents infinite loops)
 *   - it isn't the login or refresh endpoint itself
 *   - we actually have a refresh token to use
 */
function shouldRefreshAndRetry(error) {
  const request = error.config;
  return (
    error.response?.status === 401 &&
    Boolean(request) &&
    !request._retried &&
    !NO_REFRESH_ENDPOINTS.some((path) => request.url?.endsWith(path)) &&
    Boolean(tokenStorage.getRefreshToken())
  );
}

async function handleResponseError(error) {
  if (!shouldRefreshAndRetry(error)) {
    return Promise.reject(toApiError(error));
  }

  const request = error.config;
  request._retried = true;

  let newAccessToken;
  try {
    newAccessToken = await refreshTokens();
  } catch (refreshError) {
    // The refresh token is expired or revoked, so the session is over.
    // Clearing storage flips AuthContext to logged-out, and ProtectedRoute
    // redirects to /login.
    tokenStorage.clear();
    return Promise.reject(
      new ApiError(
        "Your session has expired. Please sign in again.",
        401,
        {},
        refreshError,
      ),
    );
  }

  // Replay the original request with the new token. The caller never sees the 401.
  request.headers.Authorization = `Bearer ${newAccessToken}`;
  return http(request);
}

http.interceptors.response.use((response) => response, handleResponseError);
