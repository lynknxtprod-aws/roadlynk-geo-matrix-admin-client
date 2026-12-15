import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { tokenStorage } from "@/shared/storage/tokenStorage.js";
import { clearSessionData } from "@/app/store/index.js";
import { loginAdmin, logoutAdmin } from "./auth.api.js";

const AuthContext = createContext(null);

const getSnapshot = () => Boolean(tokenStorage.getAccessToken());

export function AuthProvider({ children }) {
  const isAuthenticated = useSyncExternalStore(tokenStorage.subscribe, getSnapshot);

  const login = useCallback(async (credentials) => {
    const tokens = await loginAdmin(credentials);
    await clearSessionData();
    tokenStorage.setTokens(tokens);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutAdmin();
    } catch {
      // Clear the local session even if the server call fails.
    } finally {
      tokenStorage.clear();
    }
  }, []);

  // Signed out by any route (Log out, an expired session, another tab): forget all
  // stored selections and records so the next admin starts fresh.
  useEffect(() => {
    if (!isAuthenticated) void clearSessionData();
  }, [isAuthenticated]);

  const value = useMemo(
    () => ({ isAuthenticated, login, logout }),
    [isAuthenticated, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
