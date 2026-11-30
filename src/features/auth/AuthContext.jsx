import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import { tokenStorage } from "../../lib/auth/tokenStorage.js";
import { loginAdmin, logoutAdmin } from "./auth.api.js";

const AuthContext = createContext(null);

const getSnapshot = () => Boolean(tokenStorage.getAccessToken());

export function AuthProvider({ children }) {
  const isAuthenticated = useSyncExternalStore(tokenStorage.subscribe, getSnapshot);

  const login = useCallback(async (credentials) => {
    const tokens = await loginAdmin(credentials);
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

  const value = useMemo(
    () => ({ isAuthenticated, login, logout }),
    [isAuthenticated, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
