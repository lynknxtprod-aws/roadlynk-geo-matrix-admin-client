import { SWRConfig } from "swr";

import { ToastProvider } from "../components/ui/Toast.jsx";
import { AuthProvider } from "../features/auth/AuthContext.jsx";
export function AppProviders({ children }) {
  return (
    <SWRConfig value={{ revalidateOnFocus: false, shouldRetryOnError: false }}>
      <AuthProvider>
        <ToastProvider>{children}</ToastProvider>
      </AuthProvider>
    </SWRConfig>
  );
}
