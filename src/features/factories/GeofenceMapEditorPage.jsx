import { useEffect, useMemo, useRef, useState } from "react";
import { AdvancedMarker, Map, useMap } from "@vis.gl/react-google-maps";
import useSWR, { useSWRConfig } from "swr";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { PATHS, useScope } from "@/app/navigation.jsx";

import { getFactory, setFactoryGeofences } from "./factories.api.js";
import { factoryCoordinates } from "./factories.domain.js";
import { buildGeofencesPayload, readGeofences, shapeIsValid } from "./geofence/geofence.geometry.js";
import { countZones, geofenceRules, ZONE_TYPES } from "./geofence/geofence.rules.js";
import { useGeofenceEditor } from "./geofence/useGeofenceEditor.js";
import { GeofenceToolSidebar } from "./geofence/GeofenceToolSidebar.jsx";
import { GeofenceZoneTabs } from "./geofence/GeofenceZoneTabs.jsx";
import { GeofenceSaveButton, GeofenceSnackbar, useSnackbar } from "./geofence/GeofenceSaveControls.jsx";
import { GoogleMapsProvider, GOOGLE_MAPS_MAP_ID } from "@/shared/lib/maps/GoogleMapsProvider.jsx";
import { ApiError } from "@/shared/api/http.js";
import { useToast } from "@/shared/components/common/Toast.jsx";

const DEFAULT_CENTER = { lat: 13.0827, lng: 80.2707 };

function GeofenceEditor({ factory, point, onSave, saving }) {
  const map = useMap();
  const { snack, showError, dismiss } = useSnackbar();
  const [activeTab, setActiveTab] = useState("factory");
  const frameRef = useRef(null);
  const [fullscreen, setFullscreen] = useState(false);

  // Full screen applies to the whole frame (map + tabs + sidebar), not just the
  // map, so the tools stay visible. Google's own full-screen button is off.
  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else frameRef.current?.requestFullscreen?.();
  };

  const initial = useMemo(() => readGeofences(factory), [factory]);
  const { ready, tool, setTool, zones, collectZones, polygonPoints, finishPolygon, undoPolygonPoint } = useGeofenceEditor({
    map,
    initial,
    activeTab,
    factoryPoint: point,
  });

  const counts = useMemo(() => countZones(zones), [zones]);

  const closePolygon = () => {
    const result = finishPolygon();
    if (result === "closed") dismiss();
    else if (result === "invalid") showError("The shape's edges cross each other. Undo the last point and place it elsewhere.");
    else showError("Place at least 3 points before finishing the shape.");
  };

  // Enter closes the polygon from anywhere on the page, not only when the map has focus.
  useEffect(() => {
    if (tool !== "polygon") return undefined;
    const onKey = (event) => {
      if (event.target.closest?.("input, textarea, select, [contenteditable]")) return;
      if (event.key === "Enter") {
        event.preventDefault();
        closePolygon();
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undoPolygonPoint();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const rules = useMemo(() => geofenceRules(counts), [counts]);

  const zoomBy = (delta) => {
    if (map) map.setZoom((map.getZoom() ?? 17) + delta);
  };

  const goToFactory = () => {
    map?.panTo(point);
    map?.setZoom(18);
  };

  // Always clickable: problems are reported in the snackbar instead of disabling the button.
  const save = async () => {
    setTool("");
    const current = collectZones();
    const factoryShapes = current.filter((zone) => zone.zoneType === "factory").map((zone) => zone.shape);
    const weighbridge = current.filter((zone) => zone.zoneType === "weighbridge").map((zone) => zone.shape);
    const missing = geofenceRules(countZones(current)).filter((rule) => !rule.ok);
    const tooMany = missing.find((rule) => rule.tooMany);
    if (tooMany) {
      showError(`Remove some weighbridge zones: a factory can have ${tooMany.label.toLowerCase()}.`);
      return;
    }
    if (missing.length) {
      showError(`Add ${missing.map((rule) => rule.label.toLowerCase()).join(" and ")} before saving.`);
      return;
    }
    if (![...factoryShapes, ...weighbridge].every(shapeIsValid)) {
      showError("One of the shapes is incomplete or invalid. Remove it and draw it again.");
      return;
    }
    dismiss();
    try {
      await onSave(buildGeofencesPayload({ factory: factoryShapes, weighbridge }));
    } catch (saveError) {
      showError(saveError.message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Geofences · {factory.factoryName}</h1>
        <p className="mt-1 text-sm text-slate-600">Draw the factory zones and the weighbridge zones, then press ✓ to save them together.</p>
      </div>

      <section className="overflow-hidden rounded-[6px] border border-slate-200">
        {/* The map starts at the frame's top-left corner; Terra Draw relies on that in full screen. */}
        <div ref={frameRef} className="relative h-[calc(100vh-13rem)] min-h-[560px] w-full bg-slate-900">
          <Map
            className="absolute inset-y-0 left-0 right-60"
            mapId={GOOGLE_MAPS_MAP_ID}
            defaultCenter={point ?? DEFAULT_CENTER}
            defaultZoom={point ? 17 : 6}
            mapTypeId="satellite"
            // All Google controls are off; zoom and full screen live in the sidebar.
            disableDefaultUI
            gestureHandling="greedy"
            disableDoubleClickZoom
            clickableIcons={false}
          >
            {point && (
              <AdvancedMarker position={point} title="Factory GPS point">
                <span className="block size-3.5 rounded-full border-2 border-white bg-slate-600 shadow" />
              </AdvancedMarker>
            )}
          </Map>

          <div className="pointer-events-none absolute left-0 right-60 top-3 flex justify-center px-3">
            <div className="pointer-events-auto">
              <GeofenceZoneTabs activeTab={activeTab} onChange={setActiveTab} counts={counts} rules={rules} />
            </div>
          </div>

          {/* Floating save (bottom-right of the map) and error snackbar (bottom-centre). */}
          <div className="pointer-events-none absolute bottom-6 left-0 right-60 flex items-end justify-center gap-4 px-6">
            <GeofenceSnackbar snack={snack} onDismiss={dismiss} />
          </div>
          <div className="pointer-events-none absolute bottom-6 right-[16.5rem]">
            <GeofenceSaveButton onClick={save} saving={saving} disabled={!ready} />
          </div>

          <div className="absolute inset-y-0 right-0">
            <GeofenceToolSidebar
              activeTab={activeTab}
              counts={counts}
              tool={tool}
              onTool={setTool}
              disabled={!ready}
              onFactoryLocation={point ? goToFactory : undefined}
              onZoomIn={() => zoomBy(1)}
              onZoomOut={() => zoomBy(-1)}
              fullscreen={fullscreen}
              onToggleFullscreen={toggleFullscreen}
              polygonPoints={polygonPoints}
              onFinishPolygon={closePolygon}
              onUndoPolygonPoint={undoPolygonPoint}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ backgroundColor: ZONE_TYPES.factory.fill }} />Factory zone</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ backgroundColor: ZONE_TYPES.weighbridge.fill }} />Weighbridge zones</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-slate-600" />Factory GPS point</span>
        </div>
      </section>
    </div>
  );
}

export function GeofenceMapEditorPage() {
  const { companyId, clientId, factoryId } = useScope();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { mutate: mutateCache } = useSWRConfig();
  const clientName = location.state?.clientName;
  const overviewPath = PATHS.factory;

  const { data: factory, error, isLoading, mutate } = useSWR(
    ["factory", companyId, clientId, factoryId],
    () => getFactory(companyId, clientId, factoryId),
    // Background refreshes would reset unsaved drawings, so load once.
    { revalidateOnFocus: false, revalidateOnReconnect: false },
  );
  const [saving, setSaving] = useState(false);
  const point = useMemo(() => factoryCoordinates(factory), [factory]);
  const backToOverview = () => navigate(overviewPath, { state: { clientName } });

  const save = async (payload) => {
    setSaving(true);
    try {
      const saved = await setFactoryGeofences(companyId, clientId, factoryId, payload);
      await mutate(saved, { revalidate: !saved });
      await mutateCache((key) => Array.isArray(key) && key[0] === "factories" && key[1] === companyId && key[2] === clientId);
      toast.success("Geofences saved");
      backToOverview();
    } catch (saveError) {
      setSaving(false);
      // The editor shows this in its snackbar (visible in full screen too).
      throw new Error(saveError instanceof ApiError ? saveError.message : saveError?.message || "Unable to save geofences.");
    }
  };

  if (isLoading) {
    return <div className="mx-auto max-w-7xl space-y-4"><div className="h-16 animate-pulse rounded-xl bg-secondary" /><div className="h-[680px] animate-pulse rounded-2xl bg-secondary" /></div>;
  }
  if (error || !factory) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
        <p className="font-semibold">Unable to open geofence editor</p>
        <p className="mt-2 text-sm text-muted-foreground">{error?.message || "Factory not found."}</p>
        <Link to={overviewPath} state={{ clientName }} className="mt-4 inline-flex text-sm font-medium text-accent hover:underline">Back to factory</Link>
      </div>
    );
  }

  return (
    <GoogleMapsProvider fallbackClassName="mx-auto h-[600px] max-w-7xl rounded-2xl">
      <GeofenceEditor
        factory={factory}
        point={point}
        onSave={save}
        saving={saving}
      />
    </GoogleMapsProvider>
  );
}
