import { SWRConfig } from "swr";
import { ToastProvider } from "../components/ui/Toast.jsx";
export function AppProviders({ children }) {
  return (
    <SWRConfig value={{ revalidateOnFocus: false, shouldRetryOnError: false }}>
      <ToastProvider>{children}</ToastProvider>
    </SWRConfig>
  );
}
