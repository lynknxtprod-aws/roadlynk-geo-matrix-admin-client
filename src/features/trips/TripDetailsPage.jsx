import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import useSWR from "swr";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Pause,
  Play,
  RefreshCw,
  SkipBack,
  SkipForward,
  UserRound,
} from "lucide-react";

import { Button } from "@/shared/components/common/Button.jsx";
import { getClient } from "@/features/clients";
import { getTripDetails, TRIP_GPS_PAGE_SIZE } from "./services/tripsService.js";
import { TripMap } from "./TripMap.jsx";
import { createWarRoomSocket } from "../war-room/war-room.socket.js";

function formatDate(value, withTime = true) {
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

function formatStatus(value) {
  const status = String(value || "—").replaceAll("_", " ");
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatDistance(meters) {
  if (meters == null || !Number.isFinite(Number(meters))) return "—";
  return `${(Number(meters) / 1000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} km`;
}

function formatDuration(seconds) {
  if (seconds == null || !Number.isFinite(Number(seconds))) return "—";
  const minutes = Math.round(Number(seconds) / 60);
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return hours ? `${hours}h ${remaining}m` : `${remaining} min`;
}

function InfoCard({ label, value, detail, icon: Icon, highlight = false }) {
  return (
    <div
      className={`rounded-xl border p-4 shadow-sm ${
        highlight
          ? "border-accent/40 bg-accent/5 ring-1 ring-accent/20"
          : "border-border/70 bg-card"
      }`}
    >
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        {Icon && <Icon className="size-3.5" />}
        {label}
      </div>
      <p className="mt-2 break-words font-display text-lg font-semibold tabular-nums">
        {value ?? "—"}
      </p>
      {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="flex flex-col gap-1 border-b border-border/70 py-3 last:border-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm font-medium sm:max-w-[65%] sm:text-right">
        {value ?? "—"}
      </dd>
    </div>
  );
}

function TabButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border-b-2 px-3 py-3 text-sm font-medium transition-colors ${active ? "border-accent text-accent" : "border-transparent text-muted-foreground hover:text-foreground"}`}
    >
      {children}
    </button>
  );
}

function getEntityId(entity) {
  if (typeof entity === "string") return entity;
  return entity?._id || entity?.id || entity?.clientId || entity?.$oid || null;
}

function getTripClientId(trip) {
  const snapshot = trip?.dc?.snapshot;
  return [
    trip?.client,
    trip?.clientId,
    trip?.dc?.client,
    trip?.dc?.clientId,
    snapshot?.client,
    snapshot?.clientId,
  ]
    .map(getEntityId)
    .find(Boolean);
}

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
    enteredDealerAt: pick("enteredDealerAt"),
    distanceTravelledMeters: pick("distanceTravelledMeters"),
    deviationCount: pick("deviationCount"),
    lastDeviationAt: pick("lastDeviationAt"),
    bagCount: pick("bagCount"),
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

function TripOverview({ trip }) {
  const route = trip.approvedRoute;
  const driver = trip.driver || trip.dc?.snapshot?.driver;
  const snapshot = trip.dc?.snapshot;
  const permittedKm = Number(trip.permittedKm);
  const hasPermittedDistance =
    trip.permittedKm != null && Number.isFinite(permittedKm);
  const tripDistanceMeters = Number(trip.distanceTravelledMeters);
  const hasTripDistance =
    trip.distanceTravelledMeters != null && Number.isFinite(tripDistanceMeters);
  const tripDurationSeconds = trip.startedAt
    ? ((trip.closedAt ? new Date(trip.closedAt) : new Date()).getTime() -
        new Date(trip.startedAt).getTime()) /
      1000
    : null;
  const extraDistanceMeters =
    hasPermittedDistance && hasTripDistance
      ? Math.max(0, tripDistanceMeters - permittedKm * 2 * 1000)
      : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InfoCard
          label="Client"
          value={snapshot?.client?.clientName || trip.client?.clientName}
        />
        <InfoCard
          label="Factory"
          value={trip.factory?.factoryName || snapshot?.factory?.factoryName}
        />
        <InfoCard
          label="Dealer"
          value={
            trip.dealer?.dealerName ||
            route?.to?.name ||
            snapshot?.dealer?.dealerName
          }
        />
        <InfoCard
          label="SAP distance"
          value={formatDistance(
            Number(trip.sapKm ?? route?.sapKm ?? snapshot?.distance?.sapKm) *
              1000,
          )}
        />
        <InfoCard
          label="Permitted distance"
          value={
            hasPermittedDistance ? formatDistance(permittedKm * 1000) : "—"
          }
        />
        <InfoCard
          label="Trip distance"
          value={formatDistance(trip.distanceTravelledMeters)}
        />
        <InfoCard
          label="Extra distance"
          value={formatDistance(extraDistanceMeters)}
          icon={Activity}
          highlight
        />
        <InfoCard
          label="Trip duration"
          value={formatDuration(tripDurationSeconds)}
          detail={!trip.closedAt ? "In progress" : undefined}
          icon={Clock3}
        />
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        <section className="rounded-xl border border-border/70 bg-card p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold">
            <UserRound className="size-4 text-accent" />
            Truck & Driver
          </h2>
          <dl>
            <DetailRow label="Truck number" value={trip.truck?.truckNumber} />
            <DetailRow label="Driver name" value={driver?.driverName} />
            <DetailRow label="Mobile number" value={driver?.mobileNumber} />
            <DetailRow
              label="Licence number"
              value={
                driver?.licenceNumber ||
                trip.dc?.snapshot?.driver?.licenceNumber
              }
            />
          </dl>
        </section>

        <section className="rounded-xl border border-border/70 bg-card p-5 shadow-sm">
          <h2 className="mb-3 font-display text-sm font-semibold">
            Full Trip Details
          </h2>
          <dl>
            <DetailRow label="DC number" value={trip.dc?.dcNumber} />
            <DetailRow label="Started at" value={formatDate(trip.startedAt)} />
            <DetailRow label="Closed at" value={formatDate(trip.closedAt)} />
            <DetailRow
              label="Closed at factory"
              value={trip.closedAtFactory?.factoryName}
            />
          </dl>
        </section>

        <section className="rounded-xl border border-border/70 bg-card p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold">
            <CheckCircle2 className="size-4 text-accent" />
            Dealer Arrival & Bag Clearance
          </h2>
          <dl>
            <DetailRow
              label="Dealer entry time"
              value={formatDate(trip.enteredDealerAt)}
            />
            <DetailRow
              label="Clearance status"
              value={formatStatus(trip.clearanceStatus)}
            />
            <DetailRow
              label="Bag count"
              value={trip.bagCount?.toLocaleString("en-IN")}
            />
            <DetailRow
              label="Bag count submitted"
              value={formatDate(trip.bagCountSubmittedAt)}
            />
          </dl>
        </section>
      </div>
    </div>
  );
}

export function TripDetailsPage() {
  const { companyId, tripId } = useParams();
  const location = useLocation();
  const [trip, setTrip] = useState(null);
  const [selectedTruckNumber, setSelectedTruckNumber] = useState("");
  const [selectedTripKey, setSelectedTripKey] = useState("");
  const [noActiveTrip, setNoActiveTrip] = useState(false);
  const [gpsPoints, setGpsPoints] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [socketStatus, setSocketStatus] = useState("Connecting");
  const [socketError, setSocketError] = useState("");
  const [snapshotLoading, setSnapshotLoading] = useState(true);
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [detailLoading, setDetailLoading] = useState(true);
  const [detailError, setDetailError] = useState("");
  const [detailRetry, setDetailRetry] = useState(0);
  const [mapRefreshing, setMapRefreshing] = useState(false);
  const [mapRefreshError, setMapRefreshError] = useState("");
  const [gpsError, setGpsError] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsHasMore, setGpsHasMore] = useState(false);
  const [activeTab, setActiveTab] = useState("map");
  const [playing, setPlaying] = useState(false);
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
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
  const mapRefreshInProgressRef = useRef(false);
  const currentTripKey = `${companyId}:${tripId}`;
  desiredTruckRef.current =
    selectedTripKey === currentTripKey && selectedTruckNumber
      ? { companyId, truckNumber: selectedTruckNumber }
      : null;
  const tripClientId = getTripClientId(trip);
  const snapshotClient = trip?.dc?.snapshot?.client;
  const embeddedClientZoneKm = [trip?.client?.zoneKm, snapshotClient?.zoneKm]
    .map(Number)
    .find((zoneKm) => Number.isFinite(zoneKm) && zoneKm > 0);
  const {
    data: loadedClient,
    error: clientLoadError,
    isLoading: clientLoading,
  } = useSWR(
    companyId && tripClientId && !embeddedClientZoneKm
      ? ["client", companyId, tripClientId]
      : null,
    ([, id, clientId]) => getClient(id, clientId),
  );
  const clientZoneKm = [embeddedClientZoneKm, loadedClient?.zoneKm]
    .map(Number)
    .find((zoneKm) => Number.isFinite(zoneKm) && zoneKm > 0);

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
          setGpsPoints((current) => {
            const known = new Set(current.map((point) => point.id));
            return [
              ...current,
              ...newPoints.filter((point) => !known.has(point.id)),
            ];
          });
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

  const refreshMapData = useCallback(async () => {
    if (mapRefreshInProgressRef.current) return;
    mapRefreshInProgressRef.current = true;
    setMapRefreshing(true);
    setMapRefreshError("");

    try {
      const response = await getTripDetails(companyId, tripId, {
        gpsLimit: TRIP_GPS_PAGE_SIZE,
      });
      const apiTripTimestamp = eventTimestamp({
        recordedAt: response.trip.lastRecordedAt,
      });

      setTrip((current) => {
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
          location.state?.truckNumber ||
          "",
      );
      setSelectedTripKey(currentTripKey);
      setNoActiveTrip(false);
      setGpsPoints((current) => {
        const knownIds = new Set(current.map((point) => point.id));
        return [
          ...current,
          ...(response.gps.points || []).filter(
            (point) => !knownIds.has(point.id),
          ),
        ];
      });
    } catch (error) {
      setMapRefreshError(
        error?.message || "Unable to refresh trip data for the map.",
      );
    } finally {
      mapRefreshInProgressRef.current = false;
      setMapRefreshing(false);
    }
  }, [companyId, tripId, currentTripKey, location.state?.truckNumber]);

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
    setSelectedPoint(null);
    setGpsHasMore(false);
    setGpsLoading(false);
    setPlaying(false);
    setPlaybackIndex(0);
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
          response.trip.truck?.truckNumber || location.state?.truckNumber || "",
        );
        setSelectedTripKey(currentTripKey);
        const requestedTab = new URLSearchParams(location.search).get("tab");
        setActiveTab(
          requestedTab === "map" ||
            (requestedTab !== "overview" && response.trip.status === "closed")
            ? "map"
            : "overview",
        );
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
    location.search,
    location.state?.truckNumber,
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

    const applyActiveTrip = (activeTrip, eventName) => {
      if (
        eventName === "trip_closed" ||
        !activeTrip ||
        activeTrip.status === "closed"
      ) {
        setTrip((current) => (current?.status === "active" ? null : current));
        setNoActiveTrip(true);
        return;
      }
      setTrip((current) => mergeActiveTrip(current, activeTrip));
      setNoActiveTrip(false);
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
        setCurrentLocation((current) => locationFromPayload(payload, current));
        if (Object.hasOwn(payload, "activeTrip")) {
          applyActiveTrip(payload.activeTrip, payload.event);
        }
      }
    };

    const handleTruckLocation = (payload) => {
      const selected = desiredTruckRef.current;
      if (!selected || !matchesSelectedTruck(payload, selected)) return;

      const timestamp = eventTimestamp(payload);
      if (timestamp < latestSocketTimestampRef.current) return;
      latestSocketTimestampRef.current = timestamp;
      setCurrentLocation((current) => locationFromPayload(payload, current));
      if (Object.hasOwn(payload, "activeTrip")) {
        applyActiveTrip(payload.activeTrip, payload.event);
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
        applyActiveTrip(payload.activeTrip, payload.event);
      } else if (payload.event === "trip_closed") {
        applyActiveTrip(null, payload.event);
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
    const handleReady = () => {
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

  useEffect(() => {
    if (!playing || orderedGpsPoints.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setPlaybackIndex((current) =>
        Math.min(orderedGpsPoints.length - 1, current + playbackSpeed),
      );
    }, 250);
    return () => window.clearInterval(timer);
  }, [playing, playbackSpeed, orderedGpsPoints.length]);

  useEffect(() => {
    if (
      playing &&
      orderedGpsPoints.length > 0 &&
      playbackIndex >= orderedGpsPoints.length - 1
    ) {
      setPlaying(false);
    }
  }, [playing, playbackIndex, orderedGpsPoints.length]);

  const startPlayback = () => {
    if (!orderedGpsPoints.length) return;
    if (playbackIndex >= orderedGpsPoints.length - 1) setPlaybackIndex(0);
    setSelectedPoint(null);
    setPlaying(true);
  };
  const isClosed = trip?.status === "closed";
  const playbackPoint =
    selectedPoint ||
    (isClosed && orderedGpsPoints.length
      ? orderedGpsPoints[playbackIndex]
      : null);
  const tripBasePath = `/companies/${encodeURIComponent(companyId)}/trucks/${encodeURIComponent(location.state?.truckId || trip?.truck?._id || "")}/trips`;

  return (
    <section className="mx-auto max-w-[1440px] space-y-5">
      <div>
        <Link
          to={tripBasePath}
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent"
        >
          <ArrowLeft className="size-3.5" />
          Back to truck trips
        </Link>
        {detailLoading ? (
          <div className="h-8 w-64 animate-pulse rounded bg-secondary" />
        ) : trip ? (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-semibold tracking-tight">
                {trip.dc?.dcNumber || "Trip details"}
              </h1>
              {/* <p className="mt-1 text-sm text-muted-foreground">
                  {trip.truck?.truckNumber || "Truck"} ·{" "}
                  {trip.driver?.driverName || "Driver not recorded"} · Started{" "}
                  {formatDate(trip.startedAt)}
                </p> */}
            </div>
            <span
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${isClosed ? "bg-secondary text-muted-foreground" : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-950/50 dark:text-emerald-300"}`}
            >
              {!isClosed && (
                <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
              )}
              {isClosed ? "Completed trip" : "Active trip"}
            </span>
          </div>
        ) : noActiveTrip ? (
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight">
              No active trip
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {selectedTruckNumber || "Selected truck"} is not currently on an
              active trip.
            </p>
          </div>
        ) : null}
      </div>

      {!detailLoading && !detailError && !isClosed && selectedTruckNumber && (
        <p
          role={socketError ? "alert" : "status"}
          className={`rounded-lg border px-3 py-2 text-sm ${
            socketError
              ? "border-destructive/30 bg-destructive/5 text-destructive"
              : "border-border bg-card text-muted-foreground"
          }`}
        >
          {socketError
            ? `Live tracking unavailable: ${socketError}`
            : snapshotLoading
              ? `Waiting for a live snapshot for ${selectedTruckNumber}…`
              : socketStatus === "Connected"
                ? `Live Updates for ${selectedTruckNumber}.`
                : `Live tracking ${socketStatus.toLowerCase()}.`}
        </p>
      )}

      {detailLoading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-28 animate-pulse rounded-xl bg-secondary" />
          <div className="h-[500px] animate-pulse rounded-xl bg-secondary" />
        </div>
      ) : detailError ? (
        <div className="rounded-xl border border-border bg-card px-6 py-16 text-center">
          <p className="font-semibold">Couldn't load trip</p>
          <p className="mt-1 text-sm text-destructive">{detailError}</p>
          <Button
            className="mt-4"
            variant="secondary"
            onClick={() => setDetailRetry((attempt) => attempt + 1)}
          >
            <RefreshCw />
            Retry
          </Button>
        </div>
      ) : trip ? (
        <>
          <div className="border-b border-border">
            <nav
              className="flex gap-2 overflow-x-auto"
              aria-label="Trip detail tabs"
            >
              <TabButton
                active={activeTab === "overview"}
                onClick={() => {
                  const url = new URL(window.location.href);
                  url.searchParams.delete("tab");
                  window.history.replaceState(window.history.state, "", url);
                  setActiveTab("overview");
                }}
              >
                Trip info
              </TabButton>
              <TabButton
                active={activeTab === "map"}
                onClick={() => {
                  const url = new URL(window.location.href);
                  url.searchParams.set("tab", "map");
                  window.history.replaceState(
                    window.history.state,
                    "",
                    url.href,
                  );
                  setActiveTab("map");
                  void refreshMapData();
                }}
              >
                Map & Replay
              </TabButton>
            </nav>
          </div>

          {activeTab === "overview" && <TripOverview trip={trip} />}

          {activeTab === "map" && (
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold">
                      {isClosed
                        ? "Actual trip journey"
                        : "Active truck location"}
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {isClosed
                        ? "Actual GPS trail compared with the approved route."
                        : "Live truck position and trip details from WebSocket updates."}
                    </p>
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    {orderedGpsPoints.length.toLocaleString("en-IN")} GPS points
                    ·{" "}
                    {isClosed
                      ? gpsLoading
                        ? "Loading more…"
                        : gpsHasMore
                          ? "More available"
                          : "History loaded"
                      : "Live WebSocket position"}
                  </div>
                </div>
                {clientLoadError && (
                  <p role="alert" className="text-xs text-destructive">
                    Couldn't load the client zone radius:{" "}
                    {clientLoadError.message}
                  </p>
                )}
                {!clientZoneKm && !clientLoading && !clientLoadError && (
                  <p className="text-xs text-muted-foreground">
                    Client zone radius is unavailable for this trip.
                  </p>
                )}
                {mapRefreshing && (
                  <p role="status" className="text-xs text-muted-foreground">
                    Refreshing trip data from the server…
                  </p>
                )}
                {mapRefreshError && (
                  <p role="alert" className="text-xs text-destructive">
                    {mapRefreshError}
                    <button
                      type="button"
                      className="ml-2 underline"
                      onClick={() => void refreshMapData()}
                    >
                      Retry
                    </button>
                  </p>
                )}
                <TripMap
                  gpsPoints={orderedGpsPoints}
                  approvedRoute={trip.approvedRoute}
                  dealer={
                    trip.dealer?.location?.coordinates?.length >= 2
                      ? trip.dealer
                      : trip.dc?.snapshot?.dealer || trip.dealer
                  }
                  clientZoneKm={clientZoneKm}
                  onSelectPoint={(point) => {
                    setSelectedPoint(point);
                    setPlaying(false);
                  }}
                  currentLocation={currentLocation}
                  playbackPoint={playbackPoint}
                  isActive={!isClosed}
                />
                {isClosed && (
                  <div className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold">Trip playback</h3>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Replay the recorded GPS readings in timestamp order.
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {[1, 2, 4].map((speed) => (
                          <button
                            key={speed}
                            type="button"
                            onClick={() => setPlaybackSpeed(speed)}
                            className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${playbackSpeed === speed ? "bg-accent text-accent-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}
                          >
                            {speed}x
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="mt-4 flex items-center gap-2">
                      <Button
                        variant="secondary"
                        className="px-2"
                        onClick={() => {
                          setPlaying(false);
                          setPlaybackIndex(0);
                          setSelectedPoint(null);
                        }}
                        aria-label="Restart replay"
                      >
                        <SkipBack />
                      </Button>
                      <Button
                        className="px-3"
                        onClick={() =>
                          playing ? setPlaying(false) : startPlayback()
                        }
                        disabled={!orderedGpsPoints.length}
                      >
                        {playing ? <Pause /> : <Play />}
                        {playing ? "Pause" : "Play"}
                      </Button>
                      <Button
                        variant="secondary"
                        className="px-2"
                        onClick={() => {
                          setPlaying(false);
                          setPlaybackIndex((value) =>
                            Math.min(orderedGpsPoints.length - 1, value + 1),
                          );
                          setSelectedPoint(null);
                        }}
                        disabled={!orderedGpsPoints.length}
                        aria-label="Next GPS point"
                      >
                        <SkipForward />
                      </Button>
                      <input
                        type="range"
                        min="0"
                        max={Math.max(0, orderedGpsPoints.length - 1)}
                        value={Math.min(
                          playbackIndex,
                          Math.max(0, orderedGpsPoints.length - 1),
                        )}
                        onChange={(event) => {
                          setPlaying(false);
                          setSelectedPoint(null);
                          setPlaybackIndex(Number(event.target.value));
                        }}
                        className="ml-2 min-w-0 flex-1 accent-accent"
                        aria-label="Trip replay position"
                      />
                    </div>
                    <div className="mt-2 flex justify-between text-[0.7rem] text-muted-foreground">
                      <span>{formatDate(orderedGpsPoints[0]?.recordedAt)}</span>
                      <span>
                        {orderedGpsPoints.length
                          ? `${(playbackIndex + 1).toLocaleString("en-IN")} / ${orderedGpsPoints.length.toLocaleString("en-IN")}`
                          : "No GPS readings"}
                      </span>
                      <span>
                        {formatDate(orderedGpsPoints.at(-1)?.recordedAt)}
                      </span>
                    </div>
                  </div>
                )}
                {gpsLoading && (
                  <div className="rounded-lg bg-secondary/70 px-3 py-2 text-xs text-muted-foreground">
                    Loading GPS history ·{" "}
                    {orderedGpsPoints.length.toLocaleString("en-IN")} points
                    plotted so far…
                  </div>
                )}
                {gpsError && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm">
                    <span className="text-amber-700">{gpsError}</span>
                    {gpsHasMore && (
                      <Button
                        variant="secondary"
                        onClick={() => loadRemainingGps()}
                      >
                        <RefreshCw />
                        Retry loading
                      </Button>
                    )}
                  </div>
                )}
                {gpsHasMore && !gpsLoading && !gpsError && (
                  <Button
                    variant="secondary"
                    onClick={() => loadRemainingGps()}
                  >
                    Load remaining GPS points
                  </Button>
                )}
              </div>

              <aside className="space-y-4">
                <section className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
                  <h3 className="font-display text-sm font-semibold">
                    Route deviation
                  </h3>
                  <dl className="mt-2">
                    <DetailRow
                      label="Route status"
                      value={formatStatus(trip.routeStatus)}
                    />
                    <DetailRow
                      label="Deviation count"
                      value={trip.deviationCount ?? 0}
                    />
                    <DetailRow
                      label="Last deviation"
                      value={formatDate(trip.lastDeviationAt)}
                    />
                  </dl>
                </section>
                <section className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold">
                      Selected GPS reading
                    </h3>
                    {selectedPoint && (
                      <button
                        type="button"
                        className="text-xs font-medium text-accent"
                        onClick={() => setSelectedPoint(null)}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {playbackPoint ? (
                    <dl className="mt-2">
                      <DetailRow
                        label="Received at"
                        value={formatDate(playbackPoint.receivedAt)}
                      />
                      <DetailRow
                        label="Latitude"
                        value={Number(playbackPoint.lat).toFixed(6)}
                      />
                      <DetailRow
                        label="Longitude"
                        value={Number(playbackPoint.lng).toFixed(6)}
                      />
                      <DetailRow
                        label="Speed"
                        value={`${Number(playbackPoint.speedKmph || 0).toFixed(1)} km/h`}
                      />
                      {playbackPoint.heading !== undefined && (
                        <DetailRow
                          label="Heading"
                          value={`${Number(playbackPoint.heading || 0).toFixed(0)}°`}
                        />
                      )}
                    </dl>
                  ) : currentLocation ? (
                    <dl className="mt-2">
                      <DetailRow
                        label="Received at"
                        value={formatDate(currentLocation.receivedAt)}
                      />
                      <DetailRow
                        label="Latitude"
                        value={Number(currentLocation.lat).toFixed(6)}
                      />
                      <DetailRow
                        label="Longitude"
                        value={Number(currentLocation.lng).toFixed(6)}
                      />
                      <DetailRow
                        label="Speed"
                        value={`${Number(currentLocation.speedKmph || 0).toFixed(1)} km/h`}
                      />
                      <DetailRow
                        label="Heading"
                        value={`${Number(currentLocation.heading || 0).toFixed(0)}°`}
                      />
                    </dl>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Click the map to inspect the nearest GPS reading.
                    </p>
                  )}
                </section>
              </aside>
            </div>
          )}
        </>
      ) : noActiveTrip ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Trip details were cleared because this truck has no active trip.
              Live location remains available below.
            </p>
            <TripMap
              gpsPoints={orderedGpsPoints}
              currentLocation={currentLocation}
              playbackPoint={null}
              isActive={false}
            />
          </div>
          <aside className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
            <h2 className="font-display text-sm font-semibold">
              Selected truck location
            </h2>
            {currentLocation ? (
              <dl className="mt-2">
                <DetailRow
                  label="Recorded at"
                  value={formatDate(currentLocation.recordedAt)}
                />
                <DetailRow
                  label="Received at"
                  value={formatDate(currentLocation.receivedAt)}
                />
                <DetailRow
                  label="Latitude"
                  value={Number(currentLocation.lat).toFixed(6)}
                />
                <DetailRow
                  label="Longitude"
                  value={Number(currentLocation.lng).toFixed(6)}
                />
                <DetailRow
                  label="Speed"
                  value={`${Number(currentLocation.speedKmph || 0).toFixed(1)} km/h`}
                />
                <DetailRow
                  label="Heading"
                  value={`${Number(currentLocation.heading || 0).toFixed(0)}°`}
                />
              </dl>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                Waiting for the truck location snapshot.
              </p>
            )}
          </aside>
        </div>
      ) : null}
    </section>
  );
}
