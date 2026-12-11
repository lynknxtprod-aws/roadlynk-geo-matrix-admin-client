import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { getWarRoomSnapshot } from "./war-room.api.js";
import { createWarRoomSocket } from "./war-room.socket.js";
import { tokenStorage } from "@/shared/storage/tokenStorage.js";

function eventTime(message) {
  const value =
    message?.timestamp ??
    message?.recordedAt ??
    message?.at;

  if (!value) return 0;

  const time = new Date(value).getTime();

  return Number.isFinite(time) ? time : 0;
}

function locationEventRequiresSnapshot(snapshot, message, companyId) {
  if (!snapshot || !message?.truckNumber) return false;

  if (
    companyId &&
    String(message.companyId) !== String(companyId)
  ) {
    return false;
  }

  const item = snapshot.trucks.find(
    (row) =>
      String(row.truck?.truckNumber) ===
      String(message.truckNumber),
  );

  const currentTripId = item?.activeTrip?.activeTripId
    ? String(item.activeTrip.activeTripId)
    : null;

  const incomingTripId = message.tripId
    ? String(message.tripId)
    : null;

  // A new truck may become eligible for the War Room.
  if (!item) {
    return Boolean(incomingTripId && message.dcId);
  }

  // A trip transition may add/remove the truck from the snapshot.
  return currentTripId !== incomingTripId;
}

function applyLocationEvent(snapshot, message, companyId) {
  if (!snapshot || !message?.truckNumber) return snapshot;

  if (
    companyId &&
    String(message.companyId) !== String(companyId)
  ) {
    return snapshot;
  }

  let changed = false;

  const trucks = snapshot.trucks.map((item) => {
    if (
      String(item.truck?.truckNumber) !==
      String(message.truckNumber)
    ) {
      return item;
    }

    const currentTripId = item.activeTrip?.activeTripId
      ? String(item.activeTrip.activeTripId)
      : null;

    const incomingTripId = message.tripId
      ? String(message.tripId)
      : null;

    // Do not guess how a trip transition changes eligibility.
    if (currentTripId !== incomingTripId) {
      return item;
    }

    const currentTime = eventTime(item.location);
    const incomingTime = eventTime(message);

    // Ignore older GPS readings.
    if (
      incomingTime &&
      currentTime &&
      incomingTime <= currentTime
    ) {
      return item;
    }

    changed = true;

    const location = {
      ...(item.location ?? {}),

      lat: Number(message.lat),
      lng: Number(message.lng),

      speedKmph: Number(
        message.speedKmph ??
        item.location?.speedKmph ??
        0,
      ),

      heading: item.location?.heading ?? 0,

      recordedAt:
        message.timestamp ??
        item.location?.recordedAt ??
        null,

      receivedAt:
        message.receivedAt ??
        item.location?.receivedAt ??
        message.timestamp ??
        null,

      provider:
        message.source ??
        message.provider ??
        item.location?.provider ??
        null,
    };

    return {
      ...item,
      location,

      activeTrip: item.activeTrip
        ? {
            ...item.activeTrip,

            lastLocation: {
              lat: Number(message.lat),
              lng: Number(message.lng),
            },

            lastRecordedAt:
              message.timestamp ??
              item.activeTrip.lastRecordedAt,

            distanceTravelledMeters:
              Number.isFinite(
                Number(message.distanceTravelledKm),
              )
                ? Number(message.distanceTravelledKm) * 1000
                : item.activeTrip.distanceTravelledMeters,
          }
        : item.activeTrip,
    };
  });

  return changed
    ? { ...snapshot, trucks }
    : snapshot;
}

export function useWarRoom(companyId) {
  const [snapshot, setSnapshot] = useState(null);
  const [connectionStatus, setConnectionStatus] =
    useState("connecting");

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);

  const socketRef = useRef(null);
  const snapshotRef = useRef(null);

  const activeRef = useRef(false);
  const syncingRef = useRef(false);
  const pendingRefreshRef = useRef(false);

  const bufferedEventsRef = useRef([]);
  const refreshRef = useRef(null);

  const refreshSnapshot = useCallback(
    async ({ quiet = false } = {}) => {
      if (syncingRef.current) {
        pendingRefreshRef.current = true;
        return;
      }

      syncingRef.current = true;
      pendingRefreshRef.current = false;

      if (quiet) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      setError(null);

      try {
        let nextSnapshot =
          await getWarRoomSnapshot(companyId);

        let buffered =
          bufferedEventsRef.current.splice(0);

        const requiresAnotherSnapshot = buffered.some(
          (event) =>
            event.type === "trip_event" ||
            (
              event.type === "truck_location" &&
              locationEventRequiresSnapshot(
                nextSnapshot,
                event.payload,
                companyId,
              )
            ),
        );

        // Trip events can add or remove eligible trucks.
        if (requiresAnotherSnapshot) {
          nextSnapshot =
            await getWarRoomSnapshot(companyId);

          buffered = buffered.concat(
            bufferedEventsRef.current.splice(0),
          );
        }

        // Apply location updates received while REST was loading.
        for (const event of buffered) {
          if (event.type === "truck_location") {
            if (
              locationEventRequiresSnapshot(
                nextSnapshot,
                event.payload,
                companyId,
              )
            ) {
              pendingRefreshRef.current = true;
              continue;
            }

            nextSnapshot = applyLocationEvent(
              nextSnapshot,
              event.payload,
              companyId,
            );
          }
        }

        if (activeRef.current) {
          snapshotRef.current = nextSnapshot;
          setSnapshot(nextSnapshot);
          setLastUpdatedAt(new Date());

          if (socketRef.current?.connected) {
            setConnectionStatus("connected");
          }
        }
      } catch (requestError) {
        if (activeRef.current) {
          setError(requestError);

          setConnectionStatus(
            socketRef.current?.connected
              ? "connected"
              : "error",
          );
        }
      } finally {
        syncingRef.current = false;

        if (activeRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }

        if (
          pendingRefreshRef.current &&
          activeRef.current
        ) {
          pendingRefreshRef.current = false;

          queueMicrotask(() => {
            refreshRef.current?.({ quiet: true });
          });
        }
      }
    },
    [companyId],
  );

  refreshRef.current = refreshSnapshot;

  useEffect(() => {
    activeRef.current = true;

    bufferedEventsRef.current = [];
    snapshotRef.current = null;

    setSnapshot(null);
    setError(null);
    setIsLoading(true);
    setConnectionStatus("connecting");

    const socket = createWarRoomSocket();

    socketRef.current = socket;

    // Connection established or re-established.
    const onConnect = () => {
      if (!activeRef.current) return;

      setConnectionStatus("syncing");

      // Always reload the REST snapshot after connecting.
      void refreshRef.current?.();
    };

    const onReady = () => {
      if (
        activeRef.current &&
        !syncingRef.current
      ) {
        setConnectionStatus("connected");
      }

      if (activeRef.current && companyId) {
        socket.emit("unsubscribe_company_locations", { companyId });
        socket.emit("subscribe_company_locations", { companyId });
      }
    };

    const onCompanySnapshot = (message) => {
      if (!activeRef.current) return;

      const messageCompanyId =
        message?.companyId ??
        message?.company?._id ??
        message?.company?.id;

      if (
        companyId &&
        messageCompanyId &&
        String(messageCompanyId) !== String(companyId)
      ) {
        return;
      }

      const trucks =
        message?.trucks ??
        message?.locations ??
        message?.snapshot?.trucks ??
        message?.snapshot?.locations ??
        null;

      if (Array.isArray(trucks)) {
        snapshotRef.current = {
          ...(snapshotRef.current ?? {}),
          trucks,
          snapshotAt:
            message?.snapshotAt ??
            message?.timestamp ??
            snapshotRef.current?.snapshotAt ??
            null,
        };
        setSnapshot(snapshotRef.current);
      }
    };

    // Live GPS event from the backend.
    const onLocation = (message) => {
      if (!activeRef.current) return;

      if (syncingRef.current) {
        bufferedEventsRef.current.push({
          type: "truck_location",
          payload: message,
        });

        return;
      }

      if (
        companyId &&
        String(message?.companyId) !== String(companyId)
      ) {
        return;
      }

      const needsSnapshot =
        locationEventRequiresSnapshot(
          snapshotRef.current,
          message,
          companyId,
        );

      if (needsSnapshot) {
        void refreshRef.current?.({ quiet: true });
        return;
      }

      const updatedSnapshot = applyLocationEvent(
        snapshotRef.current,
        message,
        companyId,
      );

      snapshotRef.current = updatedSnapshot;
      setSnapshot(updatedSnapshot);
    };

    // Trip events: refresh REST because trip eligibility/details may change.
    const onTripEvent = () => {
      if (!activeRef.current) return;

      if (syncingRef.current) {
        bufferedEventsRef.current.push({
          type: "trip_event",
        });

        pendingRefreshRef.current = true;
        return;
      }

      void refreshRef.current?.({ quiet: true });
    };

    const onDisconnect = async (reason) => {
      if (!activeRef.current) return;

      setConnectionStatus("disconnected");
      bufferedEventsRef.current = [];

      // A server-initiated disconnect does not automatically reconnect.
      // First make a REST request, allowing Axios to refresh an expired token.
      if (
        reason === "io server disconnect" &&
        tokenStorage.getRefreshToken()
      ) {
        setConnectionStatus("reconnecting");

        await refreshRef.current?.({ quiet: true });

        if (
          activeRef.current &&
          tokenStorage.getAccessToken()
        ) {
          socket.connect();
        }
      }
    };

    const onConnectError = (connectError) => {
      if (!activeRef.current) return;

      setConnectionStatus("reconnecting");
      setError(connectError);

      // Keep REST data available even if Socket.IO is unavailable.
      if (
        !snapshotRef.current &&
        !syncingRef.current
      ) {
        void refreshRef.current?.();
      }
    };

    const onReconnectAttempt = () => {
      if (activeRef.current) {
        setConnectionStatus("reconnecting");
      }
    };

    socket.on("connect", onConnect);
    socket.on("war_room_ready", onReady);
    socket.on("company_locations_snapshot", onCompanySnapshot);
    socket.on("truck_location", onLocation);
    socket.on("trip_event", onTripEvent);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);

    socket.io.on(
      "reconnect_attempt",
      onReconnectAttempt,
    );

    socket.connect();

    return () => {
      activeRef.current = false;

      if (companyId) {
        socket.emit("unsubscribe_company_locations", { companyId });
      }

      socket.off("connect", onConnect);
      socket.off("war_room_ready", onReady);
      socket.off("company_locations_snapshot", onCompanySnapshot);
      socket.off("truck_location", onLocation);
      socket.off("trip_event", onTripEvent);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);

      socket.io.off(
        "reconnect_attempt",
        onReconnectAttempt,
      );

      socket.disconnect();
      socketRef.current = null;
    };
  }, [companyId]);

  const refresh = useCallback(
    () => refreshSnapshot({ quiet: true }),
    [refreshSnapshot],
  );

  return {
    snapshot,
    trucks: snapshot?.trucks ?? [],
    connectionStatus,
    isLoading,
    isRefreshing,
    error,
    lastUpdatedAt,
    refresh,
  };
}