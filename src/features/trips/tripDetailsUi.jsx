// Formatting helpers and the label/value row shared by the trip details tabs.

export function formatDate(value, withTime = true) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export function formatStatus(value) {
  const status = String(value || "—").replaceAll("_", " ");
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function formatDistance(meters) {
  if (meters == null || !Number.isFinite(Number(meters))) return "—";
  return `${(Number(meters) / 1000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} km`;
}

export function formatDuration(seconds) {
  if (seconds == null || !Number.isFinite(Number(seconds))) return "—";
  const minutes = Math.round(Number(seconds) / 60);
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return hours ? `${hours}h ${remaining}m` : `${remaining} min`;
}

export function DetailRow({ label, value }) {
  return (
    <div className="flex flex-col gap-1 border-b border-border/70 py-3 last:border-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm font-medium sm:max-w-[65%] sm:text-right">
        {value ?? "—"}
      </dd>
    </div>
  );
}
