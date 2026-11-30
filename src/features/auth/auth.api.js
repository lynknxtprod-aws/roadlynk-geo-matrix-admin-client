import { api, ApiError, AUTH_ENDPOINTS, extractTokens } from "../../lib/api/http.js";

export const ADMIN_ROLE = "ADMIN";

export async function loginAdmin({ mobileNumber, password }) {
  const response = await api.post(AUTH_ENDPOINTS.login, {
    mobileNumber,
    password,
    role: ADMIN_ROLE,
  });
  const tokens = response?.success === false ? null : extractTokens(response);
  if (!tokens) {
    throw new ApiError(response?.message || "Login failed.", 401, response);
  }
  return tokens;
}

export function logoutAdmin() {
  return api.post(AUTH_ENDPOINTS.logout);
}
