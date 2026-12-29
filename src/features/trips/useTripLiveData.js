import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getTripDetails, TRIP_GPS_PAGE_SIZE } from "./services/tripsService.js";
import { createWarRoomSocket } from "../war-room/war-room.socket.js";

function eventTimestamp(payload) {
  const value =
    payload?.timestamp ??
    payload?.recordedAt ??
    payload?.receivedAt ??
    payload?.at ??
    payload?.location?.recordedAt ??
    payload?.location?.timestamp ??
    payload?.location?.receivedAt ??
    payload?.activeTrip?.lastRecordedAt ??
    null;
  if (!value) return 0;
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function normalizedTruckNumber(value) {
  return String(value ?? "")
    .replace(/[\s-]/g, "")
    .toUpperCase();
}

function matchesSelectedTruck(payload, selected) {
  const payloadCompanyId =
    payload?.companyId ??
    payload?.truck?.companyId ??
    payload?.activeTrip?.companyId;
  const payloadTruckNumber =
    payload?.truckNumber ??
    payload?.truck?.truckNumber ??
    payload?.activeTrip?.truck?.truckNumber;
  return (
    String(payloadCompanyId ?? "") === String(selected?.companyId ?? "") &&
    normalizedTruckNumber(payloadTruckNumber) ===
      normalizedTruckNumber(selected?.truckNumber)
  );
}

function locationFromPayload(payload, previous) {
  const location = payload?.location ?? payload ?? {};
  const lat = Number(location.lat ?? payload?.lat);
  const lng = Number(location.lng ?? payload?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return previous;
  return {
    ...previous,
    ...location,
    lat,
    lng,
    speedKmph: Number(
      location.speedKmph ?? payload?.speedKmph ?? previous?.speedKmph ?? 0,
    ),
    heading: Number(
      location.heading ?? payload?.heading ?? previous?.heading ?? 0,
    ),
    recordedAt:
      location.recordedAt ??
      location.timestamp ??
      payload?.timestamp ??
      previous?.recordedAt ??
      null,
    receivedAt:
      location.receivedAt ??
      payload?.receivedAt ??
      previous?.receivedAt ??
      null,
    provider:
      location.provider ??
      payload?.source ??
      payload?.provider ??
      previous?.provider ??
      null,
  };
}

function mergeActiveTrip(previous, activeTrip) {
  const previousTripId =
    previous?.activeTripId ?? previous?.tripId ?? previous?._id;
  if (
    previousTripId &&
    activeTrip.activeTripId &&
    String(previousTripId) !== String(activeTrip.activeTripId)
  ) {
    previous = null;
  }
  const pick = (key) =>
    Object.hasOwn(activeTrip, key) ? activeTrip[key] : previous?.[key];
  const factory = activeTrip.factory;
  const driver = activeTrip.driver;
  const liveDriver = driver
    ? {
        ...previous?.driver,
        ...driver,
      }
    : pick("driver");
  const destination = Object.hasOwn(activeTrip, "destination")
    ? activeTrip.destination
    : previous?.destination;
  const dcNumber = pick("dcNumber");

  return {
    ...previous,
    _id: activeTrip.activeTripId ?? previous?._id,
    tripId: activeTrip.activeTripId ?? previous?.tripId,
    activeTripId: activeTrip.activeTripId ?? previous?.activeTripId,
    companyId: pick("companyId"),
    truck: {
      ...previous?.truck,
      ...activeTrip.truck,
    },
    status: pick("status"),
    startedAt: pick("startedAt"),
    closedAt: pick("closedAt"),
    closedAtFactory: pick("closedAtFactory"),
    factory: factory
      ? {
          ...previous?.factory,
          ...factory,
          _id: factory.factoryId ?? previous?.factory?._id,
          factoryName: factory.factoryName ?? previous?.factory?.factoryName,
        }
      : pick("factory"),
    dcId: pick("dcId"),
    dcNumber,
    dc: previous?.dc
      ? {
          ...previous.dc,
          dcNumber,
          _id: pick("dcId") ?? previous.dc._id,
          snapshot: previous.dc.snapshot
            ? {
                ...previous.dc.snapshot,
                driver: liveDriver,
              }
            : previous.dc.snapshot,
        }
      : previous?.dc,
    clientId: pick("clientId"),
    driver: liveDriver,
    dealerId: pick("dealerId"),
    dealer: destination
      ? {
          ...previous?.dealer,
          dealerName: destination.name ?? previous?.dealer?.dealerName,
          location: destination.location
            ? {
                ...previous?.dealer?.location,
                coordinates: [
                  destination.location.lng,
                  destination.location.lat,
                ],
              }
            : previous?.dealer?.location,
        }
      : destination === null
        ? null
        : previous?.dealer,
    destination,
    sapKm: pick("sapKm"),
    permittedKm: pick("permittedKm"),
    alertAtKm: pick("alertAtKm"),
    routeStatus: pick("routeStatus"),
    enteredDealerLocation: pick("enteredDealerLocation"),
    unloadingCompleted: pick("unloadingCompleted"),
    // The factory the truck returns to, and the km left to it (counted down by the server).
    returnTrip: pick("returnTrip"),
    enteredDealerAt: pick("enteredDealerAt"),
    milestones: pick("milestones"),
    distanceTravelledMeters: pick("distanceTravelledMeters"),
    deviationCount: pick("deviationCount"),
    lastDeviationAt: pick("lastDeviationAt"),
    bagCount: pick("bagCount"),
    unloadingRecords: pick("unloadingRecords"),
    clearanceStatus: pick("clearanceStatus"),
    bagCountSubmittedAt: pick("bagCountSubmittedAt"),
    thresholdAlertSent: pick("thresholdAlertSent"),
    thresholdAlertAt: pick("thresholdAlertAt"),
    thresholdAlertKm: pick("thresholdAlertKm"),
    laneId: pick("laneId"),
    lastLocation: pick("lastLocation"),
    lastRecordedAt: pick("lastRecordedAt"),
  };
}

/** Identifies a GPS reading by time and position, so a live reading and the same reading from the API match. */
function gpsPointKey(point) {
  return `${new Date(point.recordedAt).getTime()}|${Number(point.lat)}|${Number(point.lng)}`;
}

/** Adds the incoming GPS points that are not already in the list. */
function mergeGpsPoints(current, incoming) {
  const ids = new Set(current.map((point) => point.id));
  const keys = new Set(current.map(gpsPointKey));
  const added = [];
  for (const point of incoming) {
    const key = gpsPointKey(point);
    if (ids.has(point.id) || keys.has(key)) continue;
    ids.add(point.id);
    keys.add(key);
    added.push(point);
  }
  return added.length ? [...current, ...added] : current;
}

/** A GPS point built from a live WebSocket location, or null without a valid position and time. */
function livePoint(payload) {
  const location = locationFromPayload(payload, null);
  if (!location?.recordedAt || Number.isNaN(new Date(location.recordedAt).getTime())) {
    return null;
  }
  const point = {
    lat: location.lat,
    lng: location.lng,
    recordedAt: location.recordedAt,
    receivedAt: location.receivedAt,
    speedKmph: location.speedKmph,
    heading: location.heading,
    provider: location.provider,
  };
  return { ...point, id: `live:${gpsPointKey(point)}` };
}

/**
 * All data for the trip details page, kept at page level so every tab shows the
 * same values: the trip (merged with WebSocket updates), the GPS history plus
 * live readings, the latest truck location, and the live connection status.
 *
 * `onTripLoaded(trip)` runs after each initial load (not after refreshes).
 */
export function useTripLiveData({ companyId, tripId, truckNumberHint, onTripLoaded, onTripEnded }) {
  const [trip, setTrip] = useState(null);
  const [selectedTruckNumber, setSelectedTruckNumber] = useState("");
  const [selectedTripKey, setSelectedTripKey] = useState("");
  const [noActiveTrip, setNoActiveTrip] = useState(false);
  const [gpsPoints, setGpsPoints] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [socketStatus, setSocketStatus] = useState("Connecting");
  const [socketError, setSocketError] = useState("");
  const [snapshotLoading, setSnapshotLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(true);
  const [detailError, setDetailError] = useState("");
  const [detailRetry, setDetailRetry] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [gpsError, setGpsError] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsHasMore, setGpsHasMore] = useState(false);
  const cursorRef = useRef(null);
  const hasMoreRef = useRef(false);
  const loadingRef = useRef(false);
  const socketRef = useRef(null);
  const socketReadyRef = useRef(false);
  const desiredTruckRef = useRef(null);
  const subscribedTruckRef = useRef(null);
  const latestSocketTimestampRef = useRef(0);
  const snapshotTimeoutRef = useRef(null);
  const syncSubscriptionRef = useRef(null);
  const refreshInProgressRef = useRef(false);
  const refreshRef = useRef(null);
  const onTripLoadedRef = useRef(onTripLoaded);
  onTripLoadedRef.current = onTripLoaded;
  const onTripEndedRef = useRef(onTripEnded);
  onTripEndedRef.current = onTripEnded;
  // True once the trip on this page is closed: live data for the truck then
  // belongs to its next trip and must not change this one.
  const tripClosedRef = useRef(false);
  const tripRef = useRef(null);
  tripRef.current = trip;
  tripClosedRef.current = Boolean(trip && (trip.status === "closed" || trip.closedAt));
  const currentTripKey = `${companyId}:${tripId}`;
  desiredTruckRef.current =
    selectedTripKey === currentTripKey && selectedTruckNumber
      ? { companyId, truckNumber: selectedTruckNumber }
      : null;

  const orderedGpsPoints = useMemo(
    () =>
      [...gpsPoints].sort((a, b) => {
        const timeDiff =
          new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime();
        return timeDiff || String(a.id).localeCompare(String(b.id));
      }),
    [gpsPoints],
  );

  const loadRemainingGps = useCallback(
    async (signal) => {
      if (loadingRef.current || !hasMoreRef.current || !cursorRef.current)
        return;
      loadingRef.current = true;
      setGpsLoading(true);
      setGpsError("");
      try {
        while (hasMoreRef.current && cursorRef.current && !signal?.aborted) {
          const response = await getTripDetails(companyId, tripId, {
            gpsCursor: cursorRef.current,
            gpsLimit: TRIP_GPS_PAGE_SIZE,
            signal,
          });
          const newPoints = response.gps.points || [];
          setGpsPoints((current) => mergeGpsPoints(current, newPoints));
          cursorRef.current = response.gps.nextCursor || null;
          hasMoreRef.current = Boolean(
            response.gps.hasMore && response.gps.nextCursor,
          );
          setGpsHasMore(hasMoreRef.current);
        }
      } catch (error) {
        if (!signal?.aborted)
          setGpsError(
            error?.message || "Unable to load the remaining GPS history.",
          );
      } finally {
        loadingRef.current = false;
        setGpsLoading(false);
      }
    },
    [companyId, tripId],
  );

  const refresh = useCallback(async () => {
    if (refreshInProgressRef.current) return;
    refreshInProgressRef.current = true;
    setRefreshing(true);
    setRefreshError("");

    try {
      const response = await getTripDetails(companyId, tripId, {
        gpsLimit: TRIP_GPS_PAGE_SIZE,
      });
      const apiTripTimestamp = eventTimestamp({
        recordedAt: response.trip.lastRecordedAt,
      });

      setTrip((current) => {
        // Ended here already, but the server hasn't caught up: don't reopen it.
        if (tripClosedRef.current && response.trip.status === "active") {
          return {
            ...response.trip,
            status: "closed",
            closedAt: response.trip.closedAt || current?.closedAt,
          };
        }
        if (
          response.trip.status === "active" &&
          current?.status === "active" &&
          current.activeTripId &&
          latestSocketTimestampRef.current > apiTripTimestamp
        ) {
          return mergeActiveTrip(response.trip, current);
        }
        return response.trip;
      });
      setSelectedTruckNumber(
        response.trip.truck?.truckNumber ||
          truckNumberHint ||
          "",
      );
      setSelectedTripKey(currentTripKey);
      setNoActiveTrip(false);
      setGpsPoints((current) =>
        mergeGpsPoints(current, response.gps.points || []),
      );
    } catch (error) {
      setRefreshError(
        error?.message || "Unable to refresh trip data for the map.",
      );
    } finally {
      refreshInProgressRef.current = false;
      setRefreshing(false);
    }
  }, [companyId, tripId, currentTripKey, truckNumberHint]);
  refreshRef.current = refresh;

  useEffect(() => {
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError("");
    setGpsError("");
    setTrip(null);
    setNoActiveTrip(false);
    setSelectedTruckNumber("");
    setSelectedTripKey("");
    setGpsPoints([]);
    setCurrentLocation(null);
    latestSocketTimestampRef.current = 0;
    setSnapshotLoading(true);
    setSocketError("");
    setGpsHasMore(false);
    setGpsLoading(false);
    cursorRef.current = null;
    hasMoreRef.current = false;
    loadingRef.current = false;

    (async () => {
      try {
        const response = await getTripDetails(companyId, tripId, {
          gpsLimit: TRIP_GPS_PAGE_SIZE,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setTrip(response.trip);
        setSelectedTruckNumber(
          response.trip.truck?.truckNumber || truckNumberHint || "",
        );
        setSelectedTripKey(currentTripKey);
        onTripLoadedRef.current?.(response.trip);
        setGpsPoints(response.gps.points || []);
        cursorRef.current = response.gps.nextCursor || null;
        hasMoreRef.current = Boolean(
          response.gps.hasMore && response.gps.nextCursor,
        );
        setGpsHasMore(hasMoreRef.current);
        setDetailLoading(false);

        await loadRemainingGps(controller.signal);
      } catch (error) {
        if (!controller.signal.aborted) {
          setDetailError(error?.message || "Unable to load trip details.");
          setDetailLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [
    companyId,
    tripId,
    loadRemainingGps,
    truckNumberHint,
    detailRetry,
    currentTripKey,
  ]);

  useEffect(() => {
    if (trip?.status !== "active" || !desiredTruckRef.current) {
      return undefined;
    }

    const socket = createWarRoomSocket();
    socketRef.current = socket;
    socketReadyRef.current = false;
    subscribedTruckRef.current = null;
    setSocketStatus("Connecting");
    setSocketError("");

    const clearSnapshotTimeout = () => {
      if (snapshotTimeoutRef.current) {
        window.clearTimeout(snapshotTimeoutRef.current);
        snapshotTimeoutRef.current = null;
      }
    };

    const syncSubscription = () => {
      const desired = desiredTruckRef.current;
      const current = subscribedTruckRef.current;
      const sameSubscription =
        desired &&
        current &&
        desired.companyId === current.companyId &&
        normalizedTruckNumber(desired.truckNumber) ===
          normalizedTruckNumber(current.truckNumber);

      if (current && !sameSubscription && socket.connected) {
        socket.emit("unsubscribe_truck_location", current);
        subscribedTruckRef.current = null;
      }
      if (
        !desired ||
        !socket.connected ||
        !socketReadyRef.current ||
        sameSubscription
      ) {
        return;
      }

      const subscription = {
        companyId: String(desired.companyId),
        truckNumber: desired.truckNumber,
      };
      socket.emit("subscribe_truck_location", subscription);
      subscribedTruckRef.current = subscription;
      setSnapshotLoading(true);
      setSocketError("");
      clearSnapshotTimeout();
      snapshotTimeoutRef.current = window.setTimeout(() => {
        const selected = desiredTruckRef.current;
        if (
          selected &&
          selected.companyId === subscription.companyId &&
          normalizedTruckNumber(selected.truckNumber) ===
            normalizedTruckNumber(subscription.truckNumber)
        ) {
          setSnapshotLoading(false);
          setSocketError(
            "The live truck snapshot was not received. Check the connection and try again.",
          );
        }
      }, 15_000);
    };
    syncSubscriptionRef.current = syncSubscription;

    // The trip on this page ended while it was open: mark it closed at once,
    // tell the page, then reload it so it shows like any completed trip.
    const endViewedTrip = (closedAt) => {
      tripClosedRef.current = true;
      setTrip((current) =>
        current
          ? { ...current, status: "closed", closedAt: current.closedAt || closedAt }
          : current,
      );
      onTripEndedRef.current?.();
      void refreshRef.current?.();
    };

    const applyActiveTrip = (activeTrip, eventName, timestamp) => {
      const current = tripRef.current;
      // Already closed: live data now belongs to the truck's next trip.
      if (tripClosedRef.current) return;
      const viewedId = current?._id ?? current?.tripId ?? tripId;
      const otherTrip =
        activeTrip?.activeTripId &&
        viewedId &&
        String(activeTrip.activeTripId) !== String(viewedId);
      if (
        eventName === "trip_closed" ||
        !activeTrip ||
        activeTrip.status === "closed" ||
        otherTrip
      ) {
        if (current) {
          endViewedTrip(
            activeTrip?.closedAt ||
              new Date(timestamp || Date.now()).toISOString(),
          );
        } else {
          setNoActiveTrip(true);
        }
        return;
      }
      setTrip((previous) => mergeActiveTrip(previous, activeTrip));
      setNoActiveTrip(false);
    };

    // Every live position also becomes a GPS point, so the trail, the point
    // count and click-to-select all work from one list.
    const applyLocation = (payload) => {
      if (tripClosedRef.current) return;
      setCurrentLocation((current) => locationFromPayload(payload, current));
      if (payload?.activeTrip === null || payload?.event === "trip_closed") return;
      const point = livePoint(payload);
      if (point) setGpsPoints((current) => mergeGpsPoints(current, [point]));
    };

    const handleSnapshot = (payload) => {
      const selected = desiredTruckRef.current;
      if (!selected || !matchesSelectedTruck(payload, selected)) return;

      clearSnapshotTimeout();
      setSnapshotLoading(false);
      setSocketError("");
      setSocketStatus("Connected");

      const timestamp = eventTimestamp(payload);
      if (timestamp >= latestSocketTimestampRef.current) {
        latestSocketTimestampRef.current = timestamp;
        applyLocation(payload);
        if (Object.hasOwn(payload, "activeTrip")) {
          applyActiveTrip(payload.activeTrip, payload.event, timestamp);
        }
      }
    };

    const handleTruckLocation = (payload) => {
      const selected = desiredTruckRef.current;
      if (!selected || !matchesSelectedTruck(payload, selected)) return;

      const timestamp = eventTimestamp(payload);
      if (timestamp < latestSocketTimestampRef.current) return;
      latestSocketTimestampRef.current = timestamp;
      applyLocation(payload);
      if (Object.hasOwn(payload, "activeTrip")) {
        applyActiveTrip(payload.activeTrip, payload.event, timestamp);
      }
      setSnapshotLoading(false);
      setSocketError("");
      clearSnapshotTimeout();
    };

    const handleTripEvent = (payload) => {
      const selected = desiredTruckRef.current;
      if (!selected || !matchesSelectedTruck(payload, selected)) return;

      const timestamp = eventTimestamp(payload);
      if (timestamp < latestSocketTimestampRef.current) return;
      latestSocketTimestampRef.current = timestamp;
      if (Object.hasOwn(payload, "activeTrip")) {
        applyActiveTrip(payload.activeTrip, payload.event, timestamp);
      } else if (payload.event === "trip_closed") {
        applyActiveTrip(null, payload.event, timestamp);
      }
    };

    const handleConnect = () => {
      setSocketStatus("Connected, authorizing");
      clearSnapshotTimeout();
      snapshotTimeoutRef.current = window.setTimeout(() => {
        if (!socketReadyRef.current) {
          setSnapshotLoading(false);
          setSocketError(
            "The War Room socket did not become ready. Check the connection and try again.",
          );
        }
      }, 15_000);
    };
    let wasReady = false;
    const handleReady = () => {
      // After a reconnect, fetch the trip once to fill in readings missed while offline.
      if (wasReady) void refreshRef.current?.();
      wasReady = true;
      socketReadyRef.current = true;
      clearSnapshotTimeout();
      setSocketError("");
      setSocketStatus("Connected");
      syncSubscription();
    };
    const handleDisconnect = (reason) => {
      socketReadyRef.current = false;
      subscribedTruckRef.current = null;
      clearSnapshotTimeout();
      setSnapshotLoading(true);
      setSocketStatus(`Disconnected: ${reason}`);
    };
    const handleConnectError = (error) => {
      socketReadyRef.current = false;
      clearSnapshotTimeout();
      setSnapshotLoading(false);
      setSocketStatus("Connection error");
      setSocketError(error.message);
    };
    const handleSocketException = (error) => {
      clearSnapshotTimeout();
      setSnapshotLoading(false);
      setSocketError(
        error?.message ||
          "The server could not provide the selected truck snapshot.",
      );
    };
    const handleReconnectAttempt = (attempt) => {
      setSocketStatus(`Reconnecting (${attempt})`);
    };

    socket.on("connect", handleConnect);
    socket.on("war_room_ready", handleReady);
    socket.on("truck_location_snapshot", handleSnapshot);
    socket.on("truck_location", handleTruckLocation);
    socket.on("trip_event", handleTripEvent);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("exception", handleSocketException);
    socket.io.on("reconnect_attempt", handleReconnectAttempt);

    const connectTimer = window.setTimeout(() => socket.connect(), 0);

    return () => {
      window.clearTimeout(connectTimer);
      clearSnapshotTimeout();
      const subscribed = subscribedTruckRef.current;
      if (subscribed && socket.connected) {
        socket.emit("unsubscribe_truck_location", subscribed);
      }
      subscribedTruckRef.current = null;
      socketReadyRef.current = false;
      syncSubscriptionRef.current = null;
      socket.off("connect", handleConnect);
      socket.off("war_room_ready", handleReady);
      socket.off("truck_location_snapshot", handleSnapshot);
      socket.off("truck_location", handleTruckLocation);
      socket.off("trip_event", handleTripEvent);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("exception", handleSocketException);
      socket.io.off("reconnect_attempt", handleReconnectAttempt);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [trip?.status, currentTripKey, selectedTripKey, selectedTruckNumber]);

  useEffect(() => {
    setCurrentLocation(null);
    latestSocketTimestampRef.current = 0;
    setSnapshotLoading(true);
    setSocketError("");
    syncSubscriptionRef.current?.();
  }, [selectedTripKey, selectedTruckNumber]);

  return {
    trip,
    noActiveTrip,
    selectedTruckNumber,
    gpsPoints: orderedGpsPoints,
    currentLocation,
    socketStatus,
    socketError,
    snapshotLoading,
    detailLoading,
    detailError,
    retryDetails: () => setDetailRetry((attempt) => attempt + 1),
    refresh,
    refreshing,
    refreshError,
    gpsLoading,
    gpsHasMore,
    gpsError,
    loadRemainingGps,
  };
}
