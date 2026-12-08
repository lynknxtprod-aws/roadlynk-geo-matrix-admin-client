import { AlertTriangle, CheckCircle2 } from "lucide-react";

import { ZONE_TYPES, ZONE_TYPE_KEYS } from "./geofence.rules.js";

/** Two rectangular tabs on top of the map for switching between zone types. */
export function GeofenceZoneTabs({ activeTab, onChange, counts, rules }) {
  return (
    <div role="tablist" aria-label="Geofence type" className="flex overflow-hidden rounded-md border border-slate-700 bg-slate-900 shadow-lg">
      {ZONE_TYPE_KEYS.map((key, index) => {
        const type = ZONE_TYPES[key];
        const active = activeTab === key;
        const ok = rules.find((rule) => rule.key === key)?.ok;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={`flex w-48 items-center justify-between gap-3 px-4 py-2.5 text-left transition ${
              index > 0 ? "border-l border-slate-700" : ""
            } ${active ? "text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}
            style={active ? { backgroundColor: type.stroke } : undefined}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2.5 shrink-0 ring-1 ring-white/50" style={{ backgroundColor: type.fill }} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{type.label}</span>
                <span className={`block text-[0.7rem] ${active ? "text-white/80" : "text-slate-400"}`}>
                  {counts[key]} {counts[key] === 1 ? "zone" : "zones"}
                </span>
              </span>
            </span>
            {ok
              ? <CheckCircle2 className="size-4 shrink-0 text-emerald-300" aria-label="Complete" />
              : <AlertTriangle className="size-4 shrink-0 text-amber-300" aria-label="Required" />}
          </button>
        );
      })}
    </div>
  );
}
