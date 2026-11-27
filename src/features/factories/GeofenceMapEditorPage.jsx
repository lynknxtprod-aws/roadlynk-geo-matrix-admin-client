import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { CircleMarker, MapContainer, TileLayer, useMap } from "react-leaflet";
import "@geoman-io/leaflet-geoman-free";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";
import {
  ArrowLeft,
  Circle,
  Info,
  Layers,
  LocateFixed,
  Minus,
  MousePointer2,
  Pencil,
  Pentagon,
  Route,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import useSWR, { useSWRConfig } from "swr";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { getFactory, setFactoryZone } from "./factories.api.js";
import { factoryCoordinates, factoryInitials } from "./factories.domain.js";
import { ApiError } from "../../lib/api/http.js";
import { Button } from "../../components/ui/Button.jsx";
import { useToast } from "../../components/ui/Toast.jsx";

const MAX_SHAPES = 50;
const MAX_RADIUS = 100000;
const DEFAULT_CENTER = [13.0827, 80.2707];

function pointToLatLng(point) {
  return L.latLng(Number(point[1]), Number(point[0]));
}

function createLayer(item) {
  const geometry = item.geometry;
  if (item.shape === "circle") {
    const [lng, lat] = geometry?.coordinates ?? [];
    return L.circle([lat, lng], { radius: Number(item.radiusMeters || 250) });
  }
  if (item.shape === "polygon") {
    const ring = geometry?.coordinates?.[0] ?? [];
    return L.polygon(ring.map(pointToLatLng));
  }
  const points = geometry?.coordinates ?? [];
  return L.polyline(points.map(pointToLatLng));
}

function layerToPayload(layer) {
  if (layer instanceof L.Circle) {
    const center = layer.getLatLng();
    return {
      shape: "circle",
      center: { lat: center.lat, lng: center.lng },
      radiusMeters: Math.round(layer.getRadius()),
    };
  }

  const geo = layer.toGeoJSON().geometry;
  if (layer instanceof L.Polygon) {
    const ring = geo.coordinates?.[0] ?? [];
    const openRing = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
      ? ring.slice(0, -1)
      : ring;
    return {
      shape: "polygon",
      points: openRing.map(([lng, lat]) => ({ lat, lng })),
    };
  }

  return {
    shape: "line",
    points: (geo.coordinates ?? []).map(([lng, lat]) => ({ lat, lng })),
  };
}

function shapeIsValid(item) {
  if (item.shape === "circle") {
    const { lat, lng } = item.center;
    return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && item.radiusMeters > 0 && item.radiusMeters <= MAX_RADIUS;
  }
  const minimum = item.shape === "line" ? 2 : 3;
  return item.points.length >= minimum && item.points.every((point) =>
    Number.isFinite(point.lat) && Number.isFinite(point.lng) &&
    point.lat >= -90 && point.lat <= 90 && point.lng >= -180 && point.lng <= 180
  );
}

function MapCanvas({ initialShapes, factoryPoint, onMapReady, onLayersChange, onDrawingFinished }) {
  const map = useMap();
  const groupRef = useRef(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!map || !map.pm || initializedRef.current) return;
    initializedRef.current = true;

    map.pm.setGlobalOptions({ snappable: true, snapDistance: 18, allowSelfIntersection: false });
    const group = L.featureGroup().addTo(map);
    groupRef.current = group;

    (initialShapes ?? []).forEach((shape) => {
      try {
        const layer = createLayer(shape);
        layer.addTo(group);
        layer.pm?.setOptions({ allowSelfIntersection: false });
      } catch {
        // Skip malformed legacy shapes; valid shapes remain editable.
      }
    });

    const allLayers = group.getLayers();
    if (allLayers.length) {
      const bounds = group.getBounds();
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [44, 44], maxZoom: 17 });
    } else if (factoryPoint) {
      map.setView([factoryPoint.lat, factoryPoint.lng], 16);
    } else {
      map.setView(DEFAULT_CENTER, 6);
    }

    const changed = () => onLayersChange(group.getLayers().length);
    const attachLayerEvents = (layer) => {
      layer.on("pm:edit pm:dragend", changed);
      layer.on("pm:remove", () => {
        group.removeLayer(layer);
        changed();
      });
    };
    group.eachLayer(attachLayerEvents);
    const handleCreate = (event) => {
      group.addLayer(event.layer);
      attachLayerEvents(event.layer);
      changed();
      map.pm.disableDraw();
      onDrawingFinished();
    };
    const handleRemove = (event) => {
      if (event.layer) group.removeLayer(event.layer);
      changed();
    };
    map.on("pm:create", handleCreate);
    map.on("pm:remove", handleRemove);
    map.on("pm:edit", changed);
    map.on("pm:dragend", changed);

    onMapReady({ map, group });
    requestAnimationFrame(() => map.invalidateSize());

    return () => {
      map.off("pm:create", handleCreate);
      map.off("pm:remove", handleRemove);
      map.off("pm:edit", changed);
      map.off("pm:dragend", changed);
      map.removeLayer(group);
      initializedRef.current = false;
    };
  }, [map, initialShapes, factoryPoint, onMapReady, onLayersChange, onDrawingFinished]);

  return null;
}

function ToolButton({ active, onClick, children, title, disabled = false }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? "border-teal-700 bg-teal-700 text-white shadow-sm"
          : "border-border bg-card text-foreground hover:bg-secondary"
      }`}
    >
      {children}
    </button>
  );
}

export function GeofenceMapEditorPage() {
  const { companyId, clientId, factoryId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();
  const clientName = location.state?.clientName;
  const basePath = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/factories`;
  const overviewPath = `${basePath}/${encodeURIComponent(factoryId)}`;

  const { data: factory, error, isLoading, mutate } = useSWR(
    ["factory", companyId, clientId, factoryId],
    () => getFactory(companyId, clientId, factoryId),
  );

  const mapRef = useRef(null);
  const [activeTool, setActiveTool] = useState("");
  const [layerCount, setLayerCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const initialShapes = useMemo(() => factory?.zone?.shapes ?? [], [factory?.zone?.shapes]);
  const point = useMemo(() => factoryCoordinates(factory), [factory]);
  const center = useMemo(() => point ? [point.lat, point.lng] : DEFAULT_CENTER, [point?.lat, point?.lng]);

  const onMapReady = useCallback((refs) => {
    mapRef.current = refs;
    setMapReady(true);
  }, []);
  const onLayersChange = useCallback((count) => setLayerCount(count), []);
  const onDrawingFinished = useCallback(() => setActiveTool(""), []);

  useEffect(() => {
    setLayerCount(initialShapes.length);
  }, [factory?._id, initialShapes.length]);

  const stopModes = () => {
    const map = mapRef.current?.map;
    if (!map?.pm) return;
    map.pm.disableDraw();
    map.pm.disableGlobalEditMode();
    map.pm.disableGlobalDragMode();
    map.pm.disableGlobalRemovalMode();
    setActiveTool("");
  };

  const startDraw = (shape) => {
    const map = mapRef.current?.map;
    if (!map?.pm) return;
    stopModes();
    const names = { polygon: "Polygon", line: "Line", circle: "Circle", rectangle: "Rectangle" };
    map.pm.enableDraw(names[shape], {
      snappable: true,
      snapDistance: 18,
      allowSelfIntersection: false,
      templineStyle: { color: "#0f766e", weight: 3 },
      hintlineStyle: { color: "#0f766e", dashArray: [5, 5] },
      pathOptions: { color: "#0f766e", fillColor: "#14b8a6", fillOpacity: 0.16, weight: 2 },
      ...(shape === "circle" ? { minRadius: 1 } : {}),
    });
    setActiveTool(shape);
  };

  const enableMode = (mode) => {
    const map = mapRef.current?.map;
    if (!map?.pm) return;
    stopModes();
    if (mode === "edit") map.pm.enableGlobalEditMode();
    if (mode === "drag") map.pm.enableGlobalDragMode();
    if (mode === "remove") map.pm.enableGlobalRemovalMode();
    setActiveTool(mode);
  };

  const undoLastShape = () => {
    const group = mapRef.current?.group;
    const layers = group?.getLayers() ?? [];
    if (layers.length) {
      group.removeLayer(layers[layers.length - 1]);
      setLayerCount(group.getLayers().length);
    }
  };

  const clearMap = () => {
    if (!window.confirm("Clear all shapes from the map? This will not save until you click Save geofencing.")) return;
    stopModes();
    mapRef.current?.group?.clearLayers();
    setLayerCount(0);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Location is not available in this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        mapRef.current?.map?.setView([coords.latitude, coords.longitude], 17);
        setLocating(false);
      },
      (geoError) => {
        toast.error(geoError.message || "Unable to get your location.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  const save = async () => {
    const group = mapRef.current?.group;
    const layers = group?.getLayers() ?? [];
    if (!layers.length) {
      toast.error("Draw at least one geofencing area before saving.");
      return;
    }
    if (layers.length > MAX_SHAPES) {
      toast.error(`A factory can have at most ${MAX_SHAPES} geofencing shapes.`);
      return;
    }
    const shapes = layers.map(layerToPayload);
    const invalidIndex = shapes.findIndex((shape) => !shapeIsValid(shape));
    if (invalidIndex >= 0) {
      toast.error(`Geofencing shape ${invalidIndex + 1} is incomplete or invalid.`);
      return;
    }

    setSaving(true);
    try {
      const saved = await setFactoryZone(companyId, clientId, factoryId, { shapes });
      await mutate(saved, { revalidate: false });
      await mutateCache((key) => Array.isArray(key) && key[0] === "factories" && key[1] === companyId && key[2] === clientId);
      toast.success("Geofencing areas saved");
      navigate(overviewPath, { state: { clientName } });
    } catch (saveError) {
      const message = saveError instanceof ApiError ? saveError.message : saveError?.message || "Unable to save geofencing areas.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return <div className="mx-auto max-w-6xl space-y-4"><div className="h-16 animate-pulse rounded-xl bg-secondary" /><div className="h-[560px] animate-pulse rounded-2xl bg-secondary" /></div>;
  }
  if (error || !factory) {
    return <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center"><p className="font-semibold">Unable to open geofence editor</p><p className="mt-2 text-sm text-muted-foreground">{error?.message || "Factory not found."}</p><Button className="mt-4" variant="secondary" onClick={() => navigate(overviewPath, { state: { clientName } })}>Back to factory</Button></div>;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link to={overviewPath} state={{ clientName }} aria-label="Back to factory overview" className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-input bg-card shadow-sm hover:bg-secondary"><ArrowLeft className="size-4" /></Link>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{clientName || "Client"} / {factory.factoryName}</p>
            <h1 className="font-display text-2xl font-semibold tracking-tight">Geofence map editor</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">Draw, adjust and save the operational boundaries on the map.</p>
          </div>
        </div>
        <Button onClick={save} loading={saving} disabled={!mapReady}><Save />Save geofencing</Button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <section className="min-w-0 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 p-4">
            <div>
              <p className="text-sm font-semibold">{factory.factoryName}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{layerCount} shape{layerCount === 1 ? "" : "s"} on map</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ToolButton title="Use my current location" onClick={useMyLocation} disabled={locating}><LocateFixed className="size-4" />{locating ? "Locating…" : "My location"}</ToolButton>
              <ToolButton title="Undo last added shape" onClick={undoLastShape} disabled={!layerCount}><Undo2 className="size-4" />Undo</ToolButton>
              <ToolButton title="Clear all shapes" onClick={clearMap} disabled={!layerCount}><Trash2 className="size-4" />Clear</ToolButton>
            </div>
          </div>
          <div className="border-b border-border/70 bg-secondary/30 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Draw</span>
              <ToolButton active={activeTool === "polygon"} title="Draw polygon" onClick={() => startDraw("polygon")}><Pentagon className="size-4" />Polygon</ToolButton>
              <ToolButton active={activeTool === "rectangle"} title="Draw rectangle" onClick={() => startDraw("rectangle")}><Layers className="size-4" />Rectangle</ToolButton>
              <ToolButton active={activeTool === "circle"} title="Draw circle" onClick={() => startDraw("circle")}><Circle className="size-4" />Circle</ToolButton>
              <ToolButton active={activeTool === "line"} title="Draw line" onClick={() => startDraw("line")}><Route className="size-4" />Line</ToolButton>
              <span className="mx-1 hidden h-7 w-px bg-border sm:block" />
              <span className="mr-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Modify</span>
              <ToolButton active={activeTool === "edit"} title="Edit shape vertices" onClick={() => enableMode("edit")}><Pencil className="size-4" />Edit</ToolButton>
              <ToolButton active={activeTool === "drag"} title="Move shapes" onClick={() => enableMode("drag")}><MousePointer2 className="size-4" />Move</ToolButton>
              <ToolButton active={activeTool === "remove"} title="Click a shape to remove it" onClick={() => enableMode("remove")}><Minus className="size-4" />Remove</ToolButton>
            </div>
          </div>
          <div className="relative">
            <MapContainer center={center} zoom={point ? 16 : 6} scrollWheelZoom className="h-[560px] w-full map-draw">
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {point && (
                <CircleMarker
                  center={[point.lat, point.lng]}
                  radius={7}
                  pmIgnore
                  pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#64748b", fillOpacity: 1 }}
                />
              )}
              <MapCanvas
                initialShapes={initialShapes}
                factoryPoint={point}
                onMapReady={onMapReady}
                onLayersChange={onLayersChange}
                onDrawingFinished={onDrawingFinished}
              />
            </MapContainer>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/70 bg-secondary/20 px-4 py-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-teal-700" />Saved / drawn boundary</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-slate-500" />Factory GPS point</span>
            <span>Map data © OpenStreetMap contributors</span>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-card">
            <p className="eyebrow text-accent">Factory</p>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-accent/10 font-semibold text-accent">{factoryInitials(factory.factoryName)}</span>
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{factory.factoryName}</p><p className="text-xs text-muted-foreground">{factory.factoryCode || "No factory code"}</p></div>
            </div>
            <div className="mt-4 rounded-xl bg-secondary/50 p-3">
              <p className="text-xs text-muted-foreground">Factory coordinates</p>
              <p className="mt-1 font-mono text-xs">{point ? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : "Not provided"}</p>
            </div>
          </section>

          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-card">
            <h2 className="font-display text-base font-semibold">Drawing guide</h2>
            <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-teal-700/10 text-xs font-semibold text-teal-800">1</span><span><strong className="text-foreground">Choose a shape.</strong> Select polygon, rectangle, circle or line.</span></li>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-teal-700/10 text-xs font-semibold text-teal-800">2</span><span><strong className="text-foreground">Draw on the map.</strong> Click or drag to define the boundary. Finish the drawing using the map interaction.</span></li>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-teal-700/10 text-xs font-semibold text-teal-800">3</span><span><strong className="text-foreground">Adjust if needed.</strong> Use Edit to move vertices or Move to reposition a shape.</span></li>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-teal-700/10 text-xs font-semibold text-teal-800">4</span><span><strong className="text-foreground">Save geofencing.</strong> All shapes are saved together for this factory.</span></li>
            </ol>
          </section>

          <div className="flex gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sky-900">
            <Info className="mt-0.5 size-4 shrink-0" />
            <p className="text-xs leading-relaxed">Use polygon for an irregular factory perimeter, rectangle for a regular yard, circle for a radius-based boundary, and line for a linear boundary.</p>
          </div>
          <Button variant="secondary" block onClick={() => navigate(overviewPath, { state: { clientName } })}>Cancel and return</Button>
        </aside>
      </div>
    </div>
  );
}
