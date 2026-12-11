/**
 * API errors
 * ----------
 * Every failed request is converted into a single error type, `ApiError`, so
 * UI code never has to understand Axios internals or the backend's error shapes.
 *
 * Usage in a component:
 *
 *   try {
 *     await createCompany(form);
 *   } catch (err) {
 *     if (err instanceof ApiError && err.status === 409) showDuplicate(err.duplicate);
 *     else toast.error(err.message);
 *   }
 */

export class ApiError extends Error {
  /**
   * @param {string | { message?: string }} message  Human-readable message (or an object containing one).
   * @param {number} [status=0]   HTTP status code. `0` means the server was never reached.
   * @param {object} [details={}] Raw response body from the backend.
   * @param {unknown} [cause]     The original error (usually the AxiosError), kept for debugging.
   */
  constructor(message, status = 0, details = {}, cause) {
    // Some endpoints nest validation info under `details`, others put it at the top level.
    const responseDetails = details?.details ?? details;

    const readableMessage =
      typeof message === "string"
        ? message
        : typeof message?.message === "string"
          ? message.message
          : "Request failed.";

    super(readableMessage, cause ? { cause } : undefined);
    this.name = "ApiError";

    /** HTTP status (401, 404, 500…). `0` = network failure / timeout. */
    this.status = status;
    /** Required fields the backend says are missing, e.g. ["name", "gstin"]. */
    this.missing = responseDetails?.missing ?? [];
    /** Fields the backend rejected as invalid, e.g. ["mobileNumber"]. */
    this.invalid = responseDetails?.invalid ?? [];
    /** Info about a conflicting record on a duplicate (409) error. */
    this.duplicate = responseDetails?.duplicate;
    /** Full response body, for anything not covered above. */
    this.details = details;
  }
}

/**
 * Convert anything thrown by Axios into an `ApiError`.
 *
 * Message priority (first one found wins):
 *   1. body.error.message   → { error: { message: "..." } }
 *   2. body.error           → { error: "..." }
 *   3. body.message         → { message: "..." }
 *   4. a generic fallback based on the status code
 *
 * @param {unknown} error
 * @returns {ApiError}
 */
export function toApiError(error) {
  if (error instanceof ApiError) return error;

  // No response at all: offline, DNS failure, CORS block, server down, or timeout.
  if (!error?.response) {
    return new ApiError(
      "Unable to reach the RoadLynk server. Check your connection.",
      0,
      {},
      error,
    );
  }

  const { status, data } = error.response;
  const message =
    data?.error?.message ||
    (typeof data?.error === "string" ? data.error : undefined) ||
    data?.message ||
    (status >= 500
      ? `The server could not complete the request (HTTP ${status}).`
      : `Request failed (HTTP ${status}).`);

  return new ApiError(message, status, data, error);
}
