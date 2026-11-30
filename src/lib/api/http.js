/**
 * Public API entry point
 * ----------------------
 * Feature modules import from here and nowhere else in `lib/api`:
 *
 *   import { api, ApiError } from "../../lib/api/http.js";
 *
 * Module layout:
 *   config.js        base URL, timeout, auth endpoint paths
 *   errors.js        ApiError and the Axios → ApiError conversion
 *   tokenRefresh.js  refresh-token exchange (one shared refresh at a time)
 *   client.js        the Axios instance and its auth/retry interceptors
 *   http.js          this file: the public surface
 */
import { http } from "./client.js";

export { http } from "./client.js";
export { ApiError } from "./errors.js";
export { AUTH_ENDPOINTS } from "./config.js";
export { extractTokens } from "./tokenRefresh.js";

/**
 * Small wrapper around `http` that returns the response BODY instead of the
 * full Axios response, so callers write `const res = await api.get(url)` rather
 * than `(await http.get(url)).data`.
 *
 * Every method:
 *   - sends `Authorization: Bearer <accessToken>` automatically
 *   - refreshes and retries once if the token has expired
 *   - throws `ApiError` on failure
 *
 * @example
 *   // GET with query params → /api/companies/42/drivers?page=1&limit=20
 *   const res = await api.get(`/api/companies/${id}/drivers`, { params: { page: 1, limit: 20 } });
 *
 *   // POST a JSON body
 *   const created = await api.post(`/api/companies/${id}/trucks`, { number: "TN01AB1234" });
 *
 *   // PATCH a partial update
 *   await api.patch(`/api/companies/${id}`, { name: "New name" });
 */
export const api = {
  /** Fetch a resource. `config.params` becomes the query string. */
  get: async (url, config) => (await http.get(url, config)).data,
  /** Create a resource. `body` is sent as JSON (or multipart if it is FormData). */
  post: async (url, body, config) => (await http.post(url, body, config)).data,
  /** Partially update a resource: send only the fields that changed. */
  patch: async (url, body, config) => (await http.patch(url, body, config)).data,
  /** Replace a resource entirely. */
  put: async (url, body, config) => (await http.put(url, body, config)).data,
  /** Delete a resource. */
  delete: async (url, config) => (await http.delete(url, config)).data,
};
