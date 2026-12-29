import { useCallback, useEffect, useRef, useState } from "react";
import {
  TerraDraw,
  TerraDrawCircleMode,
  TerraDrawPolygonMode,
  TerraDrawRectangleMode,
  TerraDrawSelectMode,
  ValidateNotSelfIntersecting,
} from "terra-draw";
import { TerraDrawGoogleMapsAdapter } from "terra-draw-google-maps-adapter";

import { featureToShape, shapeExtent, shapeToFeature } from "./geofence.geometry.js";
import { ZONE_TYPES } from "./geofence.rules.js";

export const DRAW_TOOLS = ["polygon", "rectangle", "circle"];
export const EDIT_TOOLS = ["move", "remove"];
const SHAPE_MODES = DRAW_TOOLS;

function selectFlags(draggable) {
  return Object.fromEntries(SHAPE_MODES.map((mode) => [mode, { feature: { draggable } }]));
}

function isZoneFeature(feature) {
  return (
    feature?.geometry?.type === "Polygon" &&
    SHAPE_MODES.includes(feature.properties?.mode) &&
    Boolean(feature.properties?.zoneType) &&
    !feature.properties?.currentlyDrawing
  );
}

/** Points placed so far on the polygon being drawn (0 when none is in progress). */
function drawingPolygonPoints(draw) {
  const drawing = draw
    ?.getSnapshot()
    .find((feature) => feature.properties?.mode === "polygon" && feature.properties?.currentlyDrawing);
  return drawing ? Number(drawing.properties.committedCoordinateCount) || 0 : 0;
}

function fitShapes(map, shapes, extraPoints = []) {
  const points = [...shapes.flatMap(shapeExtent), ...extraPoints];
  if (!points.length) return false;
  const bounds = new window.google.maps.LatLngBounds();
  points.forEach((point) => bounds.extend(point));
  map.fitBounds(bounds, 64);
  return true;
}

/**
 * Drives the geofence editor: one Terra Draw instance on the Google map.
 * Every shape carries a `zoneType` ("factory" | "weighbridge") set from the
 * active tab when it is drawn; Move and Remove only act on the active tab's
 * shapes. A factory can have several factory zones and several weighbridges.
 */
export function useGeofenceEditor({ map, initial, activeTab, factoryPoint }) {
  const drawRef = useRef(null);
  const activeTabRef = useRef(activeTab);
  const toolRef = useRef("");
  const syncFrameRef = useRef(0);
  const polygonModeRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [polygonPoints, setPolygonPoints] = useState(0);
  const [tool, setToolState] = useState("");
  const [zones, setZones] = useState([]);

  const collectZones = useCallback(() => {
    const draw = drawRef.current;
    if (!draw) return [];
    return draw
      .getSnapshot()
      .filter(isZoneFeature)
      .map((feature) => ({
        id: feature.id,
        zoneType: feature.properties.zoneType,
        shape: featureToShape(feature),
      }))
      .filter((zone) => zone.shape);
  }, []);

  const sync = useCallback(() => {
    cancelAnimationFrame(syncFrameRef.current);
    syncFrameRef.current = requestAnimationFrame(() => {
      setZones(collectZones());
      setPolygonPoints(drawingPolygonPoints(drawRef.current));
    });
  }, [collectZones]);

  const setTool = useCallback((next) => {
    const draw = drawRef.current;
    if (!draw?.enabled) return;
    const mode = DRAW_TOOLS.includes(next) ? next : EDIT_TOOLS.includes(next) ? "select" : "static";
    // Pass through static so any half-drawn shape or selection is cleared.
    draw.setMode("static");
    if (mode === "select") draw.updateModeOptions("select", { flags: selectFlags(next === "move") });
    if (mode !== "static") draw.setMode(mode);
    toolRef.current = mode === "static" ? "" : next;
    setToolState(toolRef.current);
    setPolygonPoints(0);
  }, []);

  /**
   * Close the polygon being drawn, as clicking its first point does. Returns "closed",
   * "too-few" (under 3 points) or "invalid" (Terra Draw refused it: the edges cross).
   */
  const finishPolygon = useCallback(() => {
    const draw = drawRef.current;
    const mode = polygonModeRef.current;
    if (!draw?.enabled || !mode || toolRef.current !== "polygon") return "too-few";
    if (drawingPolygonPoints(draw) < 3) return "too-few";
    // Terra Draw closes a polygon on its "finish" key; there is no public close().
    mode.onKeyUp({ key: "Enter", heldKeys: [], preventDefault() {} });
    return drawingPolygonPoints(draw) ? "invalid" : "closed";
  }, []);

  /** Remove the last point placed on the polygon being drawn. */
  const undoPolygonPoint = useCallback(() => {
    if (toolRef.current !== "polygon") return;
    polygonModeRef.current?.undo();
    setPolygonPoints(drawingPolygonPoints(drawRef.current));
  }, []);

  // Create Terra Draw once the map is available.
  useEffect(() => {
    if (!map || !window.google?.maps) return undefined;
    let draw = null;
    let disposed = false;

    const styleZone = (feature) => ZONE_TYPES[feature.properties.zoneType ?? activeTabRef.current] ?? ZONE_TYPES.factory;
    const isActive = (feature) => (feature.properties.zoneType ?? activeTabRef.current) === activeTabRef.current;
    const shapeStyles = {
      fillColor: (f) => styleZone(f).fill,
      fillOpacity: (f) => (isActive(f) ? 0.45 : 0.25),
      outlineColor: (f) => styleZone(f).stroke,
      outlineOpacity: (f) => (isActive(f) ? 1 : 0.75),
      outlineWidth: (f) => (isActive(f) ? 3 : 2),
      closingPointColor: (f) => styleZone(f).fill,
      closingPointOutlineColor: "#ffffff",
      coordinatePointColor: (f) => styleZone(f).fill,
      coordinatePointOutlineColor: "#ffffff",
    };

    const start = () => {
      if (disposed) return;
      const polygonMode = new TerraDrawPolygonMode({
        styles: shapeStyles,
        validation: (feature, { updateType }) =>
          updateType === "finish" || updateType === "commit"
            ? ValidateNotSelfIntersecting(feature)
            : { valid: true },
      });
      polygonModeRef.current = polygonMode;
      draw = new TerraDraw({
        adapter: new TerraDrawGoogleMapsAdapter({ lib: window.google.maps, map, coordinatePrecision: 9 }),
        modes: [
          polygonMode,
          new TerraDrawRectangleMode({ styles: shapeStyles }),
          new TerraDrawCircleMode({ styles: shapeStyles }),
          new TerraDrawSelectMode({
            flags: selectFlags(true),
            keyEvents: { deselect: "Escape", delete: null, rotate: null, scale: null },
            styles: {
              selectedPolygonColor: (f) => styleZone(f).fill,
              selectedPolygonFillOpacity: 0.6,
              selectedPolygonOutlineColor: (f) => styleZone(f).stroke,
              selectedPolygonOutlineWidth: 4,
            },
          }),
        ],
      });
      drawRef.current = draw;

      draw.on("ready", () => {
        if (disposed) return;
        const features = [
          ...initial.factory.map((shape) => shapeToFeature(shape, "factory")),
          ...initial.weighbridge.map((shape) => shapeToFeature(shape, "weighbridge")),
        ];
        if (features.length) {
          draw.addFeatures(features).forEach((result, index) => {
            if (!result.valid) console.warn(`Skipped saved geofence shape ${index + 1}: ${result.reason}`);
          });
        }
        const initialShapes = [...initial.factory, ...initial.weighbridge];
        if (!fitShapes(map, initialShapes, factoryPoint ? [factoryPoint] : []) && factoryPoint) {
          map.setCenter(factoryPoint);
          map.setZoom(17);
        }
        setZones(collectZones());
        setReady(true);
      });

      draw.on("change", sync);

      draw.on("finish", (id, context) => {
        if (context.action !== "draw") {
          sync();
          return;
        }
        const zoneType = activeTabRef.current;
        draw.updateFeatureProperties(id, { zoneType });
        sync();
        // Leave drawing after each shape, outside Terra Draw's own event handler.
        setTimeout(() => setTool(""), 0);
      });

      draw.on("select", (id) => {
        // Defer: changing selection inside the select callback is not safe.
        setTimeout(() => {
          if (!draw.enabled || !draw.hasFeature(id)) return;
          const feature = draw.getSnapshotFeature(id);
          if (feature?.properties.zoneType !== activeTabRef.current) {
            draw.deselectFeature(id);
            return;
          }
          if (toolRef.current === "remove") {
            draw.deselectFeature(id);
            draw.removeFeatures([id]);
            sync();
          }
        }, 0);
      });

      draw.start();
    };

    const listener = map.getProjection()
      ? null
      : window.google.maps.event.addListenerOnce(map, "projection_changed", start);
    if (!listener) start();

    return () => {
      disposed = true;
      listener?.remove();
      cancelAnimationFrame(syncFrameRef.current);
      if (draw?.enabled) draw.stop();
      drawRef.current = null;
      polygonModeRef.current = null;
      toolRef.current = "";
      setToolState("");
      setReady(false);
    };
    // factoryPoint is only used for the first fit; re-creating Terra Draw for it would discard edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, initial, collectZones, sync, setTool]);

  // Switching tabs stops the current tool and re-styles shapes (active vs dimmed).
  useEffect(() => {
    activeTabRef.current = activeTab;
    const draw = drawRef.current;
    if (!draw?.enabled) return;
    setTool("");
    draw.getSnapshot().filter(isZoneFeature).forEach((feature) => {
      draw.updateFeatureProperties(feature.id, { active: feature.properties.zoneType === activeTab });
    });
  }, [activeTab, ready, setTool]);

  return { ready, tool, setTool, zones, collectZones, polygonPoints, finishPolygon, undoPolygonPoint };
}
