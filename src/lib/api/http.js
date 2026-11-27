import axios from "axios";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/backend").replace(
  /\/$/,
  "",
);

export class ApiError extends Error {
  constructor(message, status = 0, details = {}, cause) {
    const responseDetails = details?.details ?? details;
    const readableMessage =
      typeof message === "string"
        ? message
        : typeof message?.message === "string"
          ? message.message
          : "Request failed.";
    super(readableMessage, cause ? { cause } : undefined);
    this.name = "ApiError";
    this.status = status;
    this.missing = responseDetails?.missing ?? [];
    this.invalid = responseDetails?.invalid ?? [];
    this.duplicate = responseDetails?.duplicate;
    this.details = details;
  }
}

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  headers: { Accept: "application/json" },
});

http.interceptors.request.use((config) => {
  if (config.data && !(config.data instanceof FormData))
    config.headers["Content-Type"] = "application/json";
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!error.response)
      return Promise.reject(
        new ApiError(
          "Unable to reach the RoadLynk server. Check your connection.",
          0,
          {},
          error,
        ),
      );
    const { status, data } = error.response;
    const message =
      data?.error?.message ||
      (typeof data?.error === "string" ? data.error : undefined) ||
      data?.message ||
      (status >= 500
        ? `The server could not complete the request (HTTP ${status}).`
        : `Request failed (HTTP ${status}).`);
    return Promise.reject(new ApiError(message, status, data, error));
  },
);

// Feature API modules use these helpers; UI components do not import Axios directly.
export const api = {
  get: async (url, config) => (await http.get(url, config)).data,
  post: async (url, body, config) => (await http.post(url, body, config)).data,
  patch: async (url, body, config) =>
    (await http.patch(url, body, config)).data,
  put: async (url, body, config) => (await http.put(url, body, config)).data,
  delete: async (url, config) => (await http.delete(url, config)).data,
};
