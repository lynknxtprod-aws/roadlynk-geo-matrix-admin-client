import { useEffect, useMemo, useRef, useState } from "react";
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

import { Button } from "@/shared/components/common/Button.jsx";
import { SearchableSelect } from "@/shared/components/common/SearchableSelect.jsx";
import { useFlipList } from "@/shared/hooks/useFlipList.js";
import { API_BASE_URL } from "@/shared/api/config.js";
import { tokenStorage } from "@/shared/storage/tokenStorage.js";
import { getCompanies } from "@/features/companies";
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
  // Over the limit: the row turns red and shows how far over, without a minus sign.
  const negative = score !== null && score < 0;
  const shown = score === null ? null : Math.abs(score);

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
          shown === null
            ? "unavailable"
            : `${formatWarRoomNumber(shown)} kilometers${negative ? " over the limit" : ""}`
        }`}
      >
        {shown === null ? "—" : `${formatWarRoomNumber(shown)} km`}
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

function companyIdOf(value) {
  const companyId =
    value?.companyId ??
    value?._id ??
    value?.id ??
    value?.company?._id ??
    value?.company?.id ??
    value?.truck?.companyId ??
    value?.activeTrip?.companyId ??
    value?.trip?.companyId;
  return companyId === undefined || companyId === null || companyId === ""
    ? ""
    : String(companyId);
}

function eventTimestamp(value) {
  const raw =
    value?.timestamp ??
    value?.recordedAt ??
    value?.receivedAt ??
    value?.at ??
    value?.location?.timestamp ??
    value?.location?.recordedAt ??
    value?.location?.receivedAt ??
    value?.location?.time ??
    null;
  if (!raw) return 0;
  const time = new Date(raw).getTime();
  return Number.isFinite(time) ? time : 0;
}

function snapshotTrucks(payload) {
  const source =
    payload?.trucks ??
    payload?.locations ??
    payload?.snapshot?.trucks ??
    payload?.snapshot?.locations ??
    payload?.data?.trucks ??
    payload?.data?.locations ??
    [];
  return Array.isArray(source) ? source : [];
}

function truckKey(truck) {
  if (!truck) return "";
  const normalized = truck.truckNumber
    ? truck
    : normalizeWarRoomTruck(truck);
  if (normalized.truckNumber && normalized.truckNumber !== "Unknown truck") {
    return `${normalized.companyId || ""}:${normalized.truckNumber}`;
  }
  const id = normalized.truckIds?.find(Boolean);
  return id ? `${normalized.companyId || ""}:${id}` : "";
}

function QueueColumn({
  title,
  description,
  icon: Icon,
  count,
  orderKey,
  children,
  empty,
}) {
  // Cards glide to their new place when the order changes (see useFlipList).
  const listRef = useFlipList(orderKey);
  return (
    <section className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-card">
      <header className="flex items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
            <Icon className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold leading-tight">{title}</h2>
            {description && <p className="mt-0.5 truncate text-xs text-muted-foreground">{description}</p>}
          </div>
        </div>
        <span className="grid h-7 min-w-7 place-items-center rounded-full bg-secondary px-2 text-xs font-semibold tabular-nums">
          {count}
        </span>
      </header>
      {count === 0 ? (
        <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
          <span className="grid size-10 place-items-center rounded-full bg-secondary text-muted-foreground">
            <Icon className="size-4" />
          </span>
          <p className="max-w-xs text-sm text-muted-foreground">{empty}</p>
        </div>
      ) : (
        <div ref={listRef} className="space-y-3 p-3 sm:p-4">
          {children}
        </div>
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
        scoreLabel="Distance left to factory"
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
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [companySnapshots, setCompanySnapshots] = useState({});
  const [liveEventsByCompany, setLiveEventsByCompany] = useState({});
  const [eventCounts, setEventCounts] = useState({ location: 0 });
  const [socketStatus, setSocketStatus] = useState("Waiting for snapshot");
  const [socketError, setSocketError] = useState("");
  const socketRef = useRef(null);
  const socketReadyRef = useRef(false);
  const desiredSubscriptionsRef = useRef([]);
  const previousSubscriptionsRef = useRef([]);
  const liveEventSequence = useRef(0);

  const {
    data: companiesData,
    error: companiesError,
    isLoading: companiesLoading,
    mutate: mutateCompanies,
  } = useSWR(
    "war-room-companies",
    () => getCompanies({ params: { page: 1, limit: 100 } }),
    { revalidateOnFocus: false },
  );
  const companies = useMemo(
    () =>
      (companiesData ?? []).filter((company) =>
        Boolean(companyIdOf(company)),
      ),
    [companiesData],
  );

  const snapshotKey = ["war-room-trucks", selectedCompanyId || null];
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    snapshotKey,
    ([, companyId]) => getWarRoomSnapshot(companyId || undefined),
    { revalidateOnFocus: false },
  );

  const restTrucks = useMemo(
    () =>
      (data?.trucks ?? []).map(normalizeWarRoomTruck).map((truck) => ({
        ...truck,
        companyId: truck.companyId || selectedCompanyId,
      })),
    [data?.trucks, selectedCompanyId],
  );

  const trucks = useMemo(() => {
    const merged = new Map();

    for (const truck of restTrucks) {
      if (
        selectedCompanyId &&
        String(truck.companyId) !== selectedCompanyId
      ) {
        continue;
      }
      merged.set(truckKey(truck), truck);
    }

    for (const [companyId, snapshotTrucksList] of Object.entries(
      companySnapshots,
    )) {
      if (selectedCompanyId && companyId !== selectedCompanyId) continue;
      for (const truck of snapshotTrucksList) {
        merged.set(truckKey(truck), truck);
      }
    }

    for (const [companyId, liveEvents] of Object.entries(
      liveEventsByCompany,
    )) {
      if (selectedCompanyId && companyId !== selectedCompanyId) continue;

      for (const event of Object.values(liveEvents)) {
        const payload = event.payload;
        if (!payload) continue;
        let current = null;
        for (const [key, truck] of merged.entries()) {
          if (matchesWarRoomTruck(truck, payload)) {
            current = truck;
            break;
          }
        }

        if (!current) {
          const snapshotRow = {
            ...payload,
            companyId: payload.companyId || companyId,
          };
          current = normalizeWarRoomTruck(snapshotRow);
        }

        const snapshotTime =
          eventTimestamp({
            timestamp: current.locationTime,
          }) || 0;
        if (event.timestamp >= snapshotTime) {
          const updated = mergeWarRoomTruckEvent(current, payload);
          merged.set(truckKey(updated), updated);
        }
      }
    }

    return Array.from(merged.values()).filter((truck) =>
      selectedCompanyId
        ? String(truck.companyId) === selectedCompanyId
        : true,
    );
  }, [
    restTrucks,
    companySnapshots,
    liveEventsByCompany,
    selectedCompanyId,
  ]);
  const queues = useMemo(() => splitWarRoomTrucks(trucks), [trucks]);
  const desiredSubscriptionIds = useMemo(
    () =>
      selectedCompanyId
        ? [selectedCompanyId]
        : companies.map(companyIdOf).filter(Boolean),
    [selectedCompanyId, companies],
  );

  useEffect(() => {
    desiredSubscriptionsRef.current = desiredSubscriptionIds;

    const socket = socketRef.current;
    if (!socket?.connected || !socketReadyRef.current) return;

    for (const companyId of previousSubscriptionsRef.current) {
      if (!desiredSubscriptionIds.includes(companyId)) {
        socket.emit("unsubscribe_company_locations", { companyId });
      }
    }

    for (const companyId of desiredSubscriptionIds) {
      if (!previousSubscriptionsRef.current.includes(companyId)) {
        socket.emit("subscribe_company_locations", { companyId });
      }
    }

    previousSubscriptionsRef.current = [...desiredSubscriptionIds];
  }, [desiredSubscriptionIds]);

  useEffect(() => {
    const socket = io(`${API_BASE_URL || window.location.origin}/war-room`, {
      autoConnect: false,
      auth: (callback) => callback({ token: tokenStorage.getAccessToken() }),
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 15000,
    });

    socketRef.current = socket;
    setSocketStatus("Connecting");
    setSocketError("");

    const subscribeToDesiredCompanies = () => {
      for (const companyId of previousSubscriptionsRef.current) {
        socket.emit("unsubscribe_company_locations", { companyId });
      }
      for (const companyId of desiredSubscriptionsRef.current) {
        socket.emit("subscribe_company_locations", { companyId });
      }
      previousSubscriptionsRef.current = [
        ...desiredSubscriptionsRef.current,
      ];
    };

    socket.on("connect", () => {
      setSocketStatus("Connected");
      setSocketError("");
    });
    socket.on("war_room_ready", () => {
      socketReadyRef.current = true;
      setSocketStatus("Connected");
      subscribeToDesiredCompanies();
    });
    socket.on("company_locations_snapshot", (payload) => {
      const companyId = companyIdOf(payload);
      if (!companyId) return;

      const trucks = snapshotTrucks(payload).map((row, index) =>
        normalizeWarRoomTruck(
          {
            ...row,
            companyId: row?.companyId || companyId,
          },
          index,
        ),
      );
      setCompanySnapshots((current) => ({
        ...current,
        [companyId]: trucks,
      }));
    });
    socket.on("truck_location", (payload) => {
      const companyId = companyIdOf(payload);
      if (!companyId) return;

      const truck = normalizeWarRoomTruck({
        ...payload,
        companyId: payload.companyId || companyId,
      });
      const key = truckKey(truck);
      if (!key) return;

      const timestamp = eventTimestamp(payload);
      const sequence = ++liveEventSequence.current;
      setLiveEventsByCompany((current) => {
        const companyEvents = current[companyId] || {};
        const existing = companyEvents[key];
        if (existing && existing.timestamp > timestamp) return current;
        if (
          existing &&
          existing.timestamp === timestamp &&
          existing.sequence > sequence
        ) {
          return current;
        }
        return {
          ...current,
          [companyId]: {
            ...companyEvents,
            [key]: { payload, timestamp, sequence },
          },
        };
      });
      setEventCounts((current) => ({
        ...current,
        location: current.location + 1,
      }));
    });
    socket.on("disconnect", (reason) => {
      socketReadyRef.current = false;
      setSocketStatus(`Disconnected: ${reason}`);
    });
    socket.on("connect_error", (connectionError) => {
      socketReadyRef.current = false;
      setSocketStatus("Connection error");
      setSocketError(connectionError.message);
    });
    socket.io.on("reconnect_attempt", (attempt) =>
      setSocketStatus(`Reconnecting (${attempt})`),
    );
    socket.io.on("reconnect", () => {
      socketReadyRef.current = false;
      setSocketStatus("Connected");
      setSocketError("");
      mutate();
    });

    const connectTimer = window.setTimeout(() => socket.connect(), 0);

    return () => {
      window.clearTimeout(connectTimer);
      for (const companyId of previousSubscriptionsRef.current) {
        socket.emit("unsubscribe_company_locations", { companyId });
      }
      previousSubscriptionsRef.current = [];
      socketReadyRef.current = false;
      socketRef.current = null;
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [mutate]);

  const SocketIcon =
    socketStatus === "Connected"
      ? Wifi
      : socketStatus === "Connecting"
        ? Radio
        : WifiOff;

  return (
    <section className="mx-auto max-w-7xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            War Room
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live trips grouped by their next destination.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <div className="min-w-0 flex-1 sm:w-64 sm:flex-none">
            <SearchableSelect
              name="war-room-company"
              value={selectedCompanyId}
              onChange={setSelectedCompanyId}
              placeholder="All companies"
              searchPlaceholder="Search companies…"
              emptyLabel="No companies found."
              disabled={companiesLoading}
              options={[
                { value: "", label: "All companies" },
                ...companies.map((company) => ({
                  value: companyIdOf(company),
                  label:
                    company.companyName ||
                    company.name ||
                    company.companyCode ||
                    companyIdOf(company),
                  description: company.companyCode || "",
                })),
              ]}
            />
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

      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border/70 bg-card px-4 py-2.5 text-xs text-muted-foreground shadow-sm">
        <span
          className={`inline-flex items-center gap-1.5 font-semibold ${
            socketStatus === "Connected" ? "text-emerald-700" : ""
          }`}
        >
          <SocketIcon className="size-4" />
          {socketStatus}
        </span>
        <span className="hidden h-4 w-px bg-border sm:block" />
        <span className="inline-flex items-center gap-1.5">
          <Clock3 className="size-3.5" />
          {data?.snapshotAt
            ? `Snapshot ${formatWarRoomTime(data.snapshotAt)}`
            : "Live snapshot"}
        </span>
        <span className="hidden h-4 w-px bg-border sm:block" />
        <span className="tabular-nums">{eventCounts.location} location events</span>
        <span className="inline-flex items-center gap-1.5 sm:ml-auto">
          <Activity className="size-3.5" />
          <span className="tabular-nums">
            {queues.toDealer.length + queues.toFactory.length}
          </span>
          active trips with a DC
        </span>
      </div>

      {socketError && (
        <p role="status" className="mb-4 text-sm text-destructive">
          Live socket connection failed: {socketError}
        </p>
      )}
      {companiesError && (
        <p role="status" className="mb-4 text-sm text-destructive">
          Couldn’t load companies: {companiesError.message}
          <button
            type="button"
            className="ml-2 underline"
            onClick={() => mutateCompanies()}
          >
            Try again
          </button>
        </p>
      )}
      {!companiesLoading && !companiesError && companies.length === 0 ? (
        <div className="rounded-xl border border-border/70 bg-card px-6 py-16 text-center shadow-card">
          <p className="text-sm font-medium">No companies available</p>
          <p className="mt-1 text-sm text-muted-foreground">
            War Room live locations will appear after a company is added.
          </p>
        </div>
      ) : isLoading ? (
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
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <QueueColumn
              title="To Dealer"
              // description="Unloading pending · smallest distance margin first"
              icon={MapPin}
              count={queues.toDealer.length}
              orderKey={queues.toDealer.map((truck) => truck.id).join("|")}
              empty="No active, DC-attached trucks are ready for the dealer queue."
            >
              {queues.toDealer.map((truck) => (
                <div key={truck.id} data-flip-key={truck.id}>
                  <DealerCard truck={truck} />
                </div>
              ))}
            </QueueColumn>

            <QueueColumn
              title="To Factory"
              // description="Unloading complete · least distance left to the factory first"
              icon={Factory}
              count={queues.toFactory.length}
              orderKey={queues.toFactory.map((truck) => truck.id).join("|")}
              empty="No active, DC-attached trucks are waiting for factory return."
            >
              {queues.toFactory.map((truck) => (
                <div key={truck.id} data-flip-key={truck.id}>
                  <FactoryCard truck={truck} />
                </div>
              ))}
            </QueueColumn>
          </div>
        </>
      )}
    </section>
  );
}
