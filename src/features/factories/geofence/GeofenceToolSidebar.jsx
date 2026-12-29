import { Check, Circle, MapPin, Maximize2, Minimize2, Minus, MousePointer2, Pentagon, Square, Undo2, ZoomIn, ZoomOut } from "lucide-react";

import { ZONE_TYPES } from "./geofence.rules.js";

const DRAW_BUTTONS = [
  { tool: "polygon", label: "Polygon", icon: Pentagon },
  { tool: "rectangle", label: "Rectangle", icon: Square },
  { tool: "circle", label: "Circle", icon: Circle },
];

const HINTS = {
  polygon: "Click to add points. Close the shape with Finish shape, the Enter key, or by clicking the first point.",
  rectangle: "Click one corner, then click the opposite corner.",
  circle: "Click the centre, move outwards, then click to set the radius.",
  move: "Drag a shape to move it.",
  remove: "Click a shape to remove it.",
};

function SectionLabel({ children }) {
  return <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-slate-500">{children}</p>;
}

function ToolButton({ active, onClick, children, title, disabled = false, color }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-10 w-full items-center gap-3 rounded-lg border px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
        active ? "text-white shadow-sm" : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
      }`}
      style={active ? { backgroundColor: color, borderColor: color } : undefined}
    >
      {children}
    </button>
  );
}

/** Full-height tool sidebar on the right edge of the map. */
/** Shown while a polygon is being drawn: how many points, and how to close or undo. */
function PolygonControls({ points, color, onFinish, onUndo }) {
  const needed = Math.max(0, 3 - points);
  return (
    <div className="space-y-2 rounded-lg border p-3" style={{ borderColor: color }}>
      <p className="text-xs font-semibold text-slate-800">
        {points} {points === 1 ? "point" : "points"} placed
      </p>
      <p className="text-[11px] leading-snug text-slate-500">
        {needed ? `Place ${needed} more ${needed === 1 ? "point" : "points"} to make a shape.` : "Ready to close."}
      </p>
      <button
        type="button"
        onClick={onFinish}
        disabled={needed > 0}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-40"
        style={{ backgroundColor: color }}
      >
        <Check className="size-4" />Finish shape
      </button>
      <button
        type="button"
        onClick={onUndo}
        disabled={points === 0}
        className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Undo2 className="size-4" />Undo last point
      </button>
    </div>
  );
}

export function GeofenceToolSidebar({ activeTab, counts, tool, onTool, disabled, onFactoryLocation, onZoomIn, onZoomOut, fullscreen, onToggleFullscreen, polygonPoints = 0, onFinishPolygon, onUndoPolygonPoint }) {
  const zone = ZONE_TYPES[activeTab];
  const toggle = (next) => onTool(tool === next ? "" : next);
  const zoneCount = counts[activeTab];

  return (
    <aside className="flex h-full w-60 flex-col border-l border-slate-200 bg-white/95 font-sans text-slate-900 shadow-xl backdrop-blur">
      <div className="border-b border-slate-200 px-4 py-3" style={{ boxShadow: `inset 0 3px 0 ${zone.stroke}` }}>
        <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-slate-500">Editing</p>
        <p className="mt-0.5 flex items-center gap-2 text-sm font-semibold">
          <span className="size-2.5" style={{ backgroundColor: zone.fill }} />
          {zone.label}
        </p>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        <div className="space-y-2">
          <SectionLabel>Draw</SectionLabel>
          {DRAW_BUTTONS.map(({ tool: key, label, icon: Icon }) => (
            <ToolButton key={key} active={tool === key} color={zone.stroke} title={`Draw ${label.toLowerCase()}`} disabled={disabled} onClick={() => toggle(key)}>
              <Icon className="size-4" />{label}
            </ToolButton>
          ))}
          {tool === "polygon" && (
            <PolygonControls points={polygonPoints} color={zone.stroke} onFinish={onFinishPolygon} onUndo={onUndoPolygonPoint} />
          )}
        </div>

        <div className="space-y-2">
          <SectionLabel>Modify</SectionLabel>
          <ToolButton active={tool === "move"} color={zone.stroke} title="Move shapes" disabled={disabled || !zoneCount} onClick={() => toggle("move")}>
            <MousePointer2 className="size-4" />Move
          </ToolButton>
          <ToolButton active={tool === "remove"} color={zone.stroke} title="Click a shape to remove it" disabled={disabled || !zoneCount} onClick={() => toggle("remove")}>
            <Minus className="size-4" />Remove
          </ToolButton>
        </div>

        <div className="space-y-2">
          <SectionLabel>View</SectionLabel>
          <div className="grid grid-cols-2 gap-2">
            <ToolButton title="Zoom in" onClick={onZoomIn} disabled={disabled}>
              <ZoomIn className="size-4" />In
            </ToolButton>
            <ToolButton title="Zoom out" onClick={onZoomOut} disabled={disabled}>
              <ZoomOut className="size-4" />Out
            </ToolButton>
          </div>
          <ToolButton
            title={onFactoryLocation ? "Go to the factory location" : "Factory coordinates not provided"}
            onClick={onFactoryLocation}
            disabled={disabled || !onFactoryLocation}
          >
            <MapPin className="size-4" />Factory location
          </ToolButton>
          <ToolButton title={fullscreen ? "Exit full screen" : "Full screen"} onClick={onToggleFullscreen}>
            {fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            {fullscreen ? "Exit full screen" : "Full screen"}
          </ToolButton>
        </div>
      </div>

      <p className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-snug text-slate-600">
        {tool ? HINTS[tool] : `Choose a tool to add or change ${zone.label.toLowerCase()}.`}
      </p>
    </aside>
  );
}
