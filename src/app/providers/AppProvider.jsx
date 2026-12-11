import { SWRConfig } from "swr";

import { ToastProvider } from "@/shared/components/common/Toast.jsx";
import { AuthProvider } from "@/features/auth/AuthContext.jsx";
export function AppProvider({ children }) {
  return (
    <SWRConfig value={{ revalidateOnFocus: false, shouldRetryOnError: false }}>
      <AuthProvider>
        <ToastProvider>{children}</ToastProvider>
      </AuthProvider>
    </SWRConfig>
  );
}
