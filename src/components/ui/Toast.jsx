import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const dismiss = useCallback(
    (id) => setItems((current) => current.filter((item) => item.id !== id)),
    [],
  );
  const push = useCallback(
    (message, tone = "success") => {
      const id = `${Date.now()}-${Math.random()}`;
      setItems((current) => [...current, { id, message, tone }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss],
  );
  const value = useMemo(
    () => ({
      success: (m) => push(m, "success"),
      error: (m) => push(m, "error"),
      info: (m) => push(m, "info"),
    }),
    [push],
  );
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="fixed right-4 top-4 z-[2200] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
        aria-live="polite"
      >
        {items.map((item) => {
          const Icon =
            item.tone === "error"
              ? XCircle
              : item.tone === "info"
                ? Info
                : CheckCircle2;
          return (
            <div
              key={item.id}
              className="flex items-start gap-2 rounded-lg border border-border bg-card p-3 text-sm shadow-lift"
            >
              <Icon
                className={`mt-0.5 size-4 shrink-0 ${item.tone === "error" ? "text-destructive" : item.tone === "info" ? "text-muted-foreground" : "text-emerald-600"}`}
              />
              <p className="min-w-0 flex-1">{item.message}</p>
              <button
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
              >
                <X className="size-4 text-muted-foreground" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
