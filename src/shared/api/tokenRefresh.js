/**
 * Token refresh
 * -------------
 * Exchanges the stored refresh token for a fresh pair of tokens.
 *
 * Flow:
 *   1. A request fails with 401 because the access token expired.
 *   2. The response interceptor (client.js) calls `refreshTokens()`.
 *   3. We POST { refreshToken } to /api/auth/refresh-token.
 *   4. The backend returns a NEW access token AND a NEW (rotated) refresh token.
 *   5. Both are saved, and the original request is retried with the new access token.
 *
 * If several requests fail at the same moment, they all wait on the SAME refresh
 * call instead of each sending their own. This matters because the backend rotates
 * refresh tokens: a second parallel refresh would send an already-used token and fail.
 */
import axios from "axios";
import { tokenStorage } from "@/shared/storage/tokenStorage.js";
import { API_BASE_URL, AUTH_ENDPOINTS, REQUEST_TIMEOUT_MS } from "./config.js";
import { ApiError } from "./errors.js";

/**
 * Read `{ accessToken, refreshToken }` from a login or refresh response.
 *
 * Accepts both shapes:
 *   { success: true, data: { accessToken, refreshToken } }   ← current backend
 *   { accessToken, refreshToken }                             ← flat fallback
 *
 * @returns {{ accessToken: string, refreshToken: string } | null}
 *          `null` if either token is missing, so callers can treat it as a failure.
 */
export function extractTokens(body) {
  const data = body?.data ?? body;
  if (!data?.accessToken || !data?.refreshToken) return null;
  return { accessToken: data.accessToken, refreshToken: data.refreshToken };
}

/**
 * Separate Axios instance used ONLY for the refresh call.
 * It has no interceptors, so a failing refresh can never trigger another refresh
 * (which would loop forever).
 */
const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: { Accept: "application/json", "Content-Type": "application/json" },
});

/** The refresh currently in progress, shared by every caller. `null` when idle. */
let inFlightRefresh = null;

/**
 * Get a new access token, reusing an in-progress refresh if there is one.
 *
 * @returns {Promise<string>} The new access token (already saved to storage).
 * @throws  {ApiError} When there is no refresh token or the backend rejects it.
 *          The caller is responsible for ending the session.
 */
export function refreshTokens() {
  if (inFlightRefresh) return inFlightRefresh;

  const refreshToken = tokenStorage.getRefreshToken();

  inFlightRefresh = (async () => {
    if (!refreshToken) throw new ApiError("Session expired.", 401);

    const { data } = await refreshClient.post(AUTH_ENDPOINTS.refresh, {
      refreshToken,
    });

    const tokens = extractTokens(data);
    if (!tokens) throw new ApiError("Session expired.", 401, data);

    // Save BOTH tokens: the old refresh token is now invalid on the server.
    tokenStorage.setTokens(tokens);
    return tokens.accessToken;
  })().finally(() => {
    // Clear the shared promise so the next expiry starts a new refresh.
    inFlightRefresh = null;
  });

  return inFlightRefresh;
}
