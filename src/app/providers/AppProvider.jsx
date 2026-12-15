import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { SWRConfig } from "swr";

import { persistor, store } from "@/app/store/index.js";

import { ToastProvider } from "@/shared/components/common/Toast.jsx";
import { AuthProvider } from "@/features/auth/AuthContext.jsx";
export function AppProvider({ children }) {
  // PersistGate waits for the saved selections, so pages never start without them.
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <SWRConfig value={{ revalidateOnFocus: false, shouldRetryOnError: false }}>
          <AuthProvider>
            <ToastProvider>{children}</ToastProvider>
          </AuthProvider>
        </SWRConfig>
      </PersistGate>
    </Provider>
  );
}
