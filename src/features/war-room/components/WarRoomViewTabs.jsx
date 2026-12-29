import { Columns2, Factory, Map as MapIcon, Store } from "lucide-react";

export const WAR_ROOM_VIEWS = [
  { key: "split", label: "Split", icon: Columns2 },
  { key: "dealer", label: "To Dealer", icon: Store },
  { key: "factory", label: "To Factory", icon: Factory },
  { key: "map", label: "Map", icon: MapIcon },
];

/** Switches the War Room between both queues, one queue, or the live map. */
export function WarRoomViewTabs({ value, onChange, counts }) {
  return (
    <div
      role="tablist"
      aria-label="War Room view"
      className="inline-flex max-w-full overflow-x-auto rounded-[6px] border border-slate-200 bg-white p-1 shadow-sm"
    >
      {WAR_ROOM_VIEWS.map(({ key, label, icon: Icon }) => {
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-[5px] px-3.5 py-2 text-sm font-semibold transition ${
              active ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Icon className="size-4" />
            {label}
            {counts?.[key] !== undefined && (
              <span
                className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {counts[key]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
