import { useEffect, useState } from "react";
import { api } from "../../lib/api/http.js";
export function HealthDot() {
  const [healthy, setHealthy] = useState(null);
  useEffect(() => {
    let active = true;
    api
      .get("/api/health/db")
      .then((data) => active && setHealthy(data?.ok === true))
      .catch(() => active && setHealthy(false));
    return () => {
      active = false;
    };
  }, []);
  const label =
    healthy === null
      ? "Checking API"
      : healthy
        ? "API connected"
        : "API unavailable";
  return (
    <span
      title={label}
      aria-label={label}
      className="inline-flex items-center gap-2 whitespace-nowrap text-sm"
    >
      <span
        aria-hidden="true"
        className={`size-2.5 shrink-0 rounded-full ${healthy === null ? "bg-amber-400" : healthy ? "bg-emerald-500" : "bg-destructive"}`}
      />
      <span>{label}</span>
    </span>
  );
}
