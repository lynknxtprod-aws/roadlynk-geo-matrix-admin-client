import { api, ApiError } from "../../lib/api/http.js";

export async function getWarRoomSnapshot() {
  const response = await api.get("/api/war-room/trucks");
  if (!Array.isArray(response?.trucks)) {
    throw new ApiError(
      "The server returned an unexpected War Room response.",
    );
  }
  return response;
}
