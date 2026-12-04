import { io } from "socket.io-client";
import { API_BASE_URL } from "../../lib/api/config.js";
import { tokenStorage } from "../../lib/auth/tokenStorage.js";

export function createWarRoomSocket() {
  const namespaceUrl = `${API_BASE_URL}/war-room`;

  return io(namespaceUrl, {
    autoConnect: false,

    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,

    timeout: 15000,

    // Always read the latest token when connecting/reconnecting.
    auth: (callback) => {
      callback({
        token: tokenStorage.getAccessToken(),
      });
    },
  });
}