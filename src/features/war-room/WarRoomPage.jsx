import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { io } from "socket.io-client";
import {
  Activity,
  Clock3,
  Factory,
  MapPin,
  Radio,
  RefreshCw,
  Truck,
  Wifi,
  WifiOff,
} from "lucide-react";

import { Button } from "../../components/ui/Button.jsx";
import { API_BASE_URL } from "../../lib/api/config.js";
import { tokenStorage } from "../../lib/auth/tokenStorage.js";
import { getWarRoomSnapshot } from "./war-room.api.js";
import {
  formatWarRoomNumber,
  formatWarRoomTime,
  matchesWarRoomTruck,
  mergeWarRoomTruckEvent,
  normalizeWarRoomTruck,
  splitWarRoomTrucks,
} from "./war-room.domain.js";

function TruckHeading({ truck }) {
  return (
    <header className="grid min-w-0 grid-cols-2 items-center gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
          <Truck className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold">
            {truck.truckNumber}
          </p>
          <p
            className="truncate text-[11px] text-muted-foreground"
            title="Delivery challan number"
          >
            DC: {truck.dcNumber || "—"}
          </p>
        </div>
      </div>
      <div className="min-w-0 text-right">
        <p className="truncate text-sm font-medium">
          {truck.driverName || "—"}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {truck.driverMobile || "—"}
        </p>
      </div>
    </header>
  );
}

function RouteScoreRow({
  from,
  to,
  score,
  fromIcon: FromIcon,
  toIcon: ToIcon,
  scoreLabel,
}) {
  const negative = score !== null && score < 0;

  return (
    <div
      className={`mt-3 grid grid-cols-[minmax(0,1fr)_7.5rem_minmax(0,1fr)] items-center gap-2 rounded-lg border px-2 py-2.5 sm:px-3 ${
        negative
          ? "border-destructive/25 bg-destructive/10"
          : "border-emerald-500/25 bg-emerald-500/10"
      }`}
    >
      <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium sm:text-sm">
        <FromIcon className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate" title={from}>
          {from}
        </span>
      </p>
      <p
        className={`w-full rounded-full border px-2 py-1 text-center text-xs font-bold tabular-nums sm:px-3 sm:text-sm ${
          negative
            ? "border-destructive/25 bg-background text-destructive"
            : "border-emerald-500/25 bg-background text-emerald-700"
        }`}
        aria-label={`${scoreLabel} ${
          score === null
            ? "unavailable"
            : `${formatWarRoomNumber(score)} kilometers`
        }`}
      >
        {score === null ? "—" : `${formatWarRoomNumber(score)} km`}
      </p>
      <p className="flex min-w-0 items-center justify-end gap-1.5 text-right text-xs font-medium sm:text-sm">
        <span className="truncate" title={to}>
          {to}
        </span>
        <ToIcon className="size-3.5 shrink-0 text-muted-foreground" />
      </p>
    </div>
  );
}

function formatCompactTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function QueueColumn({
  title,
  description,
  icon: Icon,
  count,
  children,
  empty,
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-card">
      <header className="flex items-start justify-between gap-3 border-b border-border/70 px-4 py-4 sm:px-5">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
            <Icon className="size-4" />
          </span>
          <div>
            <h2 className="font-display text-base font-semibold">{title}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
        <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold tabular-nums">
          {count}
        </span>
      </header>
      {count === 0 ? (
        <div className="px-5 py-12 text-center text-sm text-muted-foreground">
          {empty}
        </div>
      ) : (
        <div className="space-y-3 p-3 sm:p-4">{children}</div>
      )}
    </section>
  );
}

function DealerCard({ truck }) {
  return (
    <article className="rounded-xl border border-border/70 bg-card p-3 shadow-sm transition-colors hover:border-accent/40 sm:p-4">
      <TruckHeading truck={truck} />
      <RouteScoreRow
        from={truck.factoryName}
        to={truck.dealerName || truck.dealerId || "Dealer unavailable"}
        score={truck.remainingKm}
        fromIcon={Factory}
        toIcon={MapPin}
        scoreLabel="Distance margin"
      />

      <p
        className="mt-2 flex items-center justify-end gap-1.5 border-t border-border/60 pt-2 text-[0.7rem] text-muted-foreground"
        title={formatWarRoomTime(truck.locationTime)}
      >
        <Clock3 className="size-3.5" />
        {formatCompactTime(truck.locationTime)}
      </p>
    </article>
  );
}

function FactoryCard({ truck }) {
  return (
    <article className="rounded-xl border border-border/70 bg-card p-3 shadow-sm transition-colors hover:border-accent/40 sm:p-4">
      <TruckHeading truck={truck} />
      <RouteScoreRow
        from={truck.dealerName || truck.dealerId || "Dealer unavailable"}
        to={truck.factoryName}
        score={truck.factoryScoreKm}
        fromIcon={MapPin}
        toIcon={Factory}
        scoreLabel="Factory formula score"
      />
      <p
        className="mt-2 flex items-center justify-end gap-1.5 border-t border-border/60 pt-2 text-[0.7rem] text-muted-foreground"
        title={formatWarRoomTime(truck.locationTime)}
      >
        <Clock3 className="size-3.5" />
        {formatCompactTime(truck.locationTime)}
      </p>
    </article>
  );
}

export function WarRoomPage() {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    "war-room-trucks",
    getWarRoomSnapshot,
    { revalidateOnFocus: false },
  );
  const [liveEvents, setLiveEvents] = useState({});
  const [eventCounts, setEventCounts] = useState({ location: 0, trip: 0 });
  const [socketStatus, setSocketStatus] = useState("Waiting for snapshot");
  const [socketError, setSocketError] = useState("");
  const liveEventSequence = useRef(0);

  const trucks = useMemo(
    () =>
      (data?.trucks ?? []).map(normalizeWarRoomTruck).map((truck) =>
        Object.values(liveEvents[truck.id] || {})
          .sort((left, right) => left.sequence - right.sequence)
          .reduce(
            (current, event) => mergeWarRoomTruckEvent(current, event.payload),
            truck,
          ),
      ),
    [data?.trucks, liveEvents],
  );
  const trucksRef = useRef(trucks);
  trucksRef.current = trucks;
  const hasSnapshot = data !== undefined;
  const queues = useMemo(() => splitWarRoomTrucks(trucks), [trucks]);
  const handleSocketEvent = useCallback((eventType, payload) => {
    const truck = trucksRef.current.find((item) =>
      matchesWarRoomTruck(item, payload),
    );
    setEventCounts((current) => ({
      ...current,
      [eventType === "truck_location" ? "location" : "trip"]:
        current[eventType === "truck_location" ? "location" : "trip"] + 1,
    }));
    if (!truck) return;

    const sequence = ++liveEventSequence.current;
    setLiveEvents((current) => ({
      ...current,
      [truck.id]: {
        ...current[truck.id],
        [eventType]: { payload, sequence },
      },
    }));
  }, []);

  useEffect(() => {
    if (!hasSnapshot) return undefined;

    const socket = io(`${API_BASE_URL || window.location.origin}/war-room`, {
      auth: (callback) => callback({ token: tokenStorage.getAccessToken() }),
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 15000,
    });

    setSocketStatus("Connecting");
    setSocketError("");
    socket.on("connect", () => {
      setSocketStatus("Connected");
      setSocketError("");
    });
    socket.on("truck_location", (payload) =>
      handleSocketEvent("truck_location", payload),
    );
    socket.on("trip_event", (payload) =>
      handleSocketEvent("trip_event", payload),
    );
    socket.on("disconnect", (reason) =>
      setSocketStatus(`Disconnected: ${reason}`),
    );
    socket.on("connect_error", (connectionError) => {
      setSocketStatus("Connection error");
      setSocketError(connectionError.message);
    });
    socket.io.on("reconnect_attempt", (attempt) =>
      setSocketStatus(`Reconnecting (${attempt})`),
    );
    socket.io.on("reconnect", () => {
      setSocketStatus("Connected");
      setSocketError("");
      mutate();
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [hasSnapshot, handleSocketEvent, mutate]);

  const SocketIcon =
    socketStatus === "Connected"
      ? Wifi
      : socketStatus === "Connecting"
        ? Radio
        : WifiOff;

  return (
    <section className="mx-auto max-w-7xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            War Room
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live trips grouped by their next destination.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <div className="text-right">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                socketStatus === "Connected"
                  ? "text-emerald-700"
                  : "text-muted-foreground"
              }`}
            >
              <SocketIcon className="size-4" />
              {socketStatus}
            </span>
            <p className="text-xs text-muted-foreground">
              {eventCounts.location} location · {eventCounts.trip} trip events
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => mutate()}
            loading={isValidating}
          >
            <RefreshCw />
            Refresh
          </Button>
        </div>
      </div>

      {socketError && (
        <p role="status" className="mb-4 text-sm text-destructive">
          Live socket connection failed: {socketError}
        </p>
      )}
      {isLoading ? (
        <div
          className="grid gap-5 lg:grid-cols-2"
          aria-busy="true"
          aria-label="Loading War Room trips"
        >
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-72 animate-pulse rounded-xl bg-secondary"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
          <p className="text-sm font-medium">Couldn’t load War Room trucks</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-destructive">
            {error.message}
          </p>
          <Button variant="secondary" className="mt-4" onClick={() => mutate()}>
            <RefreshCw />
            Try again
          </Button>
        </div>
      ) : (
        <>
          <div className="mb-4 flex items-center gap-2 text-xs text-muted-foreground">
            <Clock3 className="size-3.5" />
            {data?.snapshotAt
              ? `Snapshot ${formatWarRoomTime(data.snapshotAt)}`
              : "Live snapshot"}
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <QueueColumn
              title="To Dealer"
              // description="Unloading pending · smallest distance margin first"
              icon={MapPin}
              count={queues.toDealer.length}
              empty="No active, DC-attached trucks are ready for the dealer queue."
            >
              {queues.toDealer.map((truck) => (
                <DealerCard key={truck.id} truck={truck} />
              ))}
            </QueueColumn>

            <QueueColumn
              title="To Factory"
              // description="Unloading complete · lowest factory priority score first"
              icon={Factory}
              count={queues.toFactory.length}
              empty="No active, DC-attached trucks are waiting for factory return."
            >
              {queues.toFactory.map((truck) => (
                <FactoryCard key={truck.id} truck={truck} />
              ))}
            </QueueColumn>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <Activity className="size-3.5" />
            {queues.toDealer.length + queues.toFactory.length} active trips with
            an attached DC
          </div>
        </>
      )}
    </section>
  );
}
