// Single source of truth for the admin session tokens.
// The axios client reads/writes here; React subscribes to stay in sync.

const ACCESS_KEY = "roadlynk.accessToken";
const REFRESH_KEY = "roadlynk.refreshToken";

const listeners = new Set();

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // Storage unavailable (private mode etc.); session lasts for this page only.
  }
}

let accessToken = read(ACCESS_KEY);
let refreshToken = read(REFRESH_KEY);

function notify() {
  listeners.forEach((listener) => listener());
}

export const tokenStorage = {
  getAccessToken: () => accessToken,
  getRefreshToken: () => refreshToken,

  setTokens(tokens) {
    accessToken = tokens?.accessToken || null;
    refreshToken = tokens?.refreshToken || null;
    write(ACCESS_KEY, accessToken);
    write(REFRESH_KEY, refreshToken);
    notify();
  },

  clear() {
    accessToken = null;
    refreshToken = null;
    write(ACCESS_KEY, null);
    write(REFRESH_KEY, null);
    notify();
  },

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

// Keep multiple open tabs in sync (login/logout in one tab applies to all).
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== ACCESS_KEY && event.key !== REFRESH_KEY) return;
    accessToken = read(ACCESS_KEY);
    refreshToken = read(REFRESH_KEY);
    notify();
  });
}
