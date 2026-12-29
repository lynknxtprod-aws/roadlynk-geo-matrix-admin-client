import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { io } from "socket.io-client";
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Factory,
  Info,
  Gauge,
  MapPin,
  Package,
  PackageOpen,
  RefreshCw,
  Route,
  Search,
  ShieldCheck,
  Store,
  Truck,
  X,
} from "lucide-react";

import { useDispatch, useSelector } from "react-redux";
import { PATHS, useGo } from "@/app/navigation.jsx";
import { setTripTab, setWarRoomCompanyId, setWarRoomView } from "@/app/store/uiSlice.js";
import { Button } from "@/shared/components/common/Button.jsx";
import { SearchableSelect } from "@/shared/components/common/SearchableSelect.jsx";
import { useFlipList } from "@/shared/hooks/useFlipList.js";
import { API_BASE_URL } from "@/shared/api/config.js";
import { tokenStorage } from "@/shared/storage/tokenStorage.js";
import { getCompanies } from "@/features/companies";
import { getWarRoomSnapshot } from "./war-room.api.js";
import { WarRoomMap } from "./components/WarRoomMap.jsx";
import { WAR_ROOM_VIEWS, WarRoomViewTabs } from "./components/WarRoomViewTabs.jsx";
import {
  formatWarRoomNumber,
  formatWarRoomTime,
  matchesWarRoomTruck,
  mergeWarRoomTruckEvent,
  normalizeWarRoomTruck,
  splitWarRoomTrucks,
} from "./war-room.domain.js";

// Medium-dark panels and cards; each queue has one solid accent colour
// (blue for deliveries, green for returns), red when a truck is over its limit.
const TONES = {
  dealer: {
    solid: "bg-blue-500",
    text: "text-blue-400",
    ink: "text-blue-600",
    stripe: "border-l-blue-500",
    bar: "bg-blue-500",
  },
  factory: {
    solid: "bg-green-500",
    text: "text-green-400",
    ink: "text-green-600",
    stripe: "border-l-green-500",
    bar: "bg-green-500",
  },
};

function TruckHeading({ truck, tone }) {
  return (
    <header className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-[5px] bg-slate-100 text-slate-600">
        <Truck className="size-4" />
      </span>
      <p className="font-mono text-sm font-bold tracking-tight text-slate-900">{truck.truckNumber}</p>
      <span
        className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 ring-1 ring-slate-200"
        title="Delivery challan number"
      >
        {truck.dcNumber || "No DC"}
      </span>
      <div className="ml-auto flex min-w-0 items-center gap-2 text-xs">
        <span className="truncate text-sm font-medium text-slate-800">{truck.driverName || "No driver"}</span>
        {truck.driverMobile && <span className="font-mono text-slate-500">{truck.driverMobile}</span>}
        <span className="text-slate-300">·</span>
        <span className="whitespace-nowrap text-slate-500" title={`Last ping ${formatWarRoomTime(truck.locationTime)}`}>
          {formatCompactTime(truck.locationTime)}
        </span>
      </div>
    </header>
  );
}

function RouteScoreRow({ from, to, score, fromIcon: FromIcon, toIcon: ToIcon, scoreLabel, tone }) {
  // Over the limit: the badge turns red and shows how far over, without a minus sign.
  const negative = score !== null && score < 0;
  const shown = score === null ? null : Math.abs(score);
  // The distance is green in both queues, red only when over the limit.
  const line = negative ? "bg-red-300" : "bg-green-300";

  return (
    <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-3">
      <p className="flex min-w-0 shrink items-center gap-1.5 text-sm text-slate-600">
        <FromIcon className="size-4 shrink-0 text-slate-400" />
        <span className="truncate" title={from}>{from}</span>
      </p>
      <span className={`h-px min-w-4 flex-1 ${line}`} />
      <span
        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-bold tabular-nums text-white shadow-sm ${negative ? "bg-red-500" : "bg-green-600"}`}
        aria-label={`${scoreLabel} ${
          shown === null ? "unavailable" : `${formatWarRoomNumber(shown)} kilometers${negative ? " over the limit" : ""}`
        }`}
      >
        {shown === null ? "—" : `${formatWarRoomNumber(shown)} km`}
        <ArrowRight className="size-3.5" />
      </span>
      <span className={`h-px min-w-4 flex-1 ${line}`} />
      <p className="flex min-w-0 shrink items-center justify-end gap-1.5 text-right text-sm font-semibold text-slate-900">
        <span className="truncate" title={to}>{to}</span>
        <ToIcon className="size-4 shrink-0 text-slate-400" />
      </p>
    </div>
  );
}

function formatCompactTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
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

function QueueColumn({ title, description, icon: Icon, tone, count, orderKey, children, empty }) {
  // Cards glide to their new place when the order changes (see useFlipList).
  const listRef = useFlipList(orderKey);
  return (
    <section className="flex flex-col overflow-hidden rounded-[5px] bg-slate-800 shadow-lg ring-1 ring-slate-900/10">
      <div className={`h-1 ${tone.bar}`} />
      <header className="flex items-center justify-between gap-3 border-b border-slate-700 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-[5px] bg-white/10 text-white">
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold leading-tight text-white">
              {title}
              <span className={`grid h-6 min-w-6 place-items-center rounded-full bg-white/15 px-1.5 text-xs font-bold tabular-nums text-white`}>
                {count}
              </span>
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-400">{description}</p>
          </div>
        </div>
        <p className="hidden shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 sm:block">
          Truck / DC <span className="mx-1">·</span> Driver / Ping
        </p>
      </header>
      {count === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
          <span className="grid size-11 place-items-center rounded-full bg-slate-700 text-slate-400">
            <Icon className="size-5" />
          </span>
          <p className="max-w-xs text-sm text-slate-400">{empty}</p>
        </div>
      ) : (
        <div ref={listRef} className="flex-1 space-y-2.5 p-3 sm:p-4">
          {children}
        </div>
      )}
    </section>
  );
}

function formatCount(value) {
  return Number.isFinite(value) ? value.toLocaleString("en-IN") : "—";
}

const formatKm = (value) => (Number.isFinite(value) ? `${formatWarRoomNumber(value)} km` : "—");

/** The trip's distance limits: SAP km, permitted km, and the buffer between them. */
function DistanceLimitsRow({ truck }) {
  const { sapKm, permittedDistanceKm } = truck;
  const bufferKm =
    Number.isFinite(sapKm) && Number.isFinite(permittedDistanceKm) ? permittedDistanceKm - sapKm : null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-slate-100 pt-3 text-sm">
      <p className="flex items-center gap-2 text-slate-600" title="One-way lane distance on the DC">
        <Route className="size-4 text-slate-400" />
        SAP km
        <span className="font-bold tabular-nums text-slate-900">{formatKm(sapKm)}</span>
      </p>
      <p className="flex items-center gap-2 text-slate-600" title="Most the truck may travel on this trip">
        <Gauge className="size-4 text-slate-400" />
        Permitted km
        <span className="font-bold tabular-nums text-slate-900">{formatKm(permittedDistanceKm)}</span>
      </p>
      <p className="flex items-center gap-2 text-slate-600" title="Permitted km minus SAP km">
        <ShieldCheck className="size-4 text-slate-400" />
        Buffer km
        <span className={`font-bold tabular-nums ${bufferKm !== null && bufferKm < 0 ? "text-red-600" : "text-slate-900"}`}>
          {formatKm(bufferKm)}
        </span>
      </p>
    </div>
  );
}

/** Unloading progress, shown on the cards in the single-queue views. */
function BagStatsRow({ truck }) {
  const { unloadingCount, bagsRemaining, totalBags } = truck;
  const unloadedShare =
    Number.isFinite(totalBags) && totalBags > 0 && Number.isFinite(bagsRemaining)
      ? Math.min(100, Math.max(0, ((totalBags - bagsRemaining) / totalBags) * 100))
      : null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-slate-100 pt-3 text-sm">
      <p className="flex items-center gap-2 text-slate-600">
        <PackageOpen className="size-4 text-slate-400" />
        Times unloaded
        <span className="font-bold tabular-nums text-slate-900">{formatCount(unloadingCount)}</span>
      </p>
      <p className="flex items-center gap-2 text-slate-600">
        <Package className="size-4 text-slate-400" />
        Bags remaining
        <span className="font-bold tabular-nums text-slate-900">{formatCount(bagsRemaining)}</span>
        <span className="text-slate-400">of {formatCount(totalBags)}</span>
      </p>
      {unloadedShare !== null && (
        <div
          className="ml-auto flex min-w-40 flex-1 items-center gap-2 sm:max-w-xs"
          title={`${Math.round(unloadedShare)}% of bags unloaded`}
        >
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-slate-500" style={{ width: `${unloadedShare}%` }} />
          </div>
          <span className="text-xs tabular-nums text-slate-500">{Math.round(unloadedShare)}% unloaded</span>
        </div>
      )}
    </div>
  );
}

function TruckCard({ truck, tone, from, to, score, fromIcon, toIcon, scoreLabel, onOpen, detailed = false }) {
  const negative = score !== null && score < 0;
  const open = onOpen && truck.tripId ? () => onOpen(truck) : null;
  return (
    <article
      role={open ? "link" : undefined}
      tabIndex={open ? 0 : undefined}
      aria-label={open ? `Open trip for ${truck.truckNumber}` : undefined}
      onClick={open ?? undefined}
      onKeyDown={
        open
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                open();
              }
            }
          : undefined
      }
      className={`${open ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400" : ""} rounded-[5px] border border-l-4 border-slate-200 bg-white p-3 shadow-md transition-[box-shadow,transform] hover:-translate-y-px hover:shadow-lg sm:p-4 ${
        negative ? "border-l-red-500 bg-red-50 ring-1 ring-red-300" : "border-l-green-500"
      }`}
    >
      <TruckHeading truck={truck} tone={tone} />
      <RouteScoreRow
        from={from}
        to={to}
        score={score}
        fromIcon={fromIcon}
        toIcon={toIcon}
        scoreLabel={scoreLabel}
        tone={tone}
      />
      {detailed && (
        <>
          <DistanceLimitsRow truck={truck} />
          <BagStatsRow truck={truck} />
        </>
      )}
    </article>
  );
}

function DealerCard({ truck, onOpen, detailed }) {
  return (
    <TruckCard
      truck={truck}
      onOpen={onOpen}
      detailed={detailed}
      tone={TONES.dealer}
      from={truck.factoryName}
      to={truck.dealerName || truck.dealerId || "Dealer unavailable"}
      score={truck.remainingKm}
      fromIcon={Factory}
      toIcon={MapPin}
      scoreLabel="Distance margin"
    />
  );
}

function FactoryCard({ truck, onOpen, detailed }) {
  return (
    <TruckCard
      truck={truck}
      onOpen={onOpen}
      detailed={detailed}
      tone={TONES.factory}
      from={truck.dealerName || truck.dealerId || "Dealer unavailable"}
      to={truck.returnFactoryName || truck.factoryName}
      score={truck.factoryScoreKm}
      fromIcon={MapPin}
      toIcon={Factory}
      scoreLabel="Distance left to factory"
    />
  );
}

function StatCard({ label, children, icon: Icon }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[5px] border border-slate-200 bg-white px-5 py-4 shadow-sm">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <div className="mt-1.5 flex items-baseline gap-2">{children}</div>
      </div>
      <span className="grid size-10 shrink-0 place-items-center rounded-[5px] bg-slate-100 text-slate-600">
        <Icon className="size-5" />
      </span>
    </div>
  );
}

function matchesSearch(truck, query) {
  if (!query) return true;
  return [truck.truckNumber, truck.driverName, truck.driverMobile, truck.dcNumber, truck.factoryName, truck.returnFactoryName, truck.dealerName]
    .filter(Boolean)
    .some((value) => String(value).toLowerCase().includes(query));
}

/** Search; the queue's own order (least distance left first) is kept. */
function arrange(list, query) {
  return list.filter((truck) => matchesSearch(truck, query));
}

export function WarRoomPage() {
  // The company filter is kept in the saved app state, so it stays selected
  // when you leave the War Room and come back (or reload the page).
  const dispatch = useDispatch();
  const selectedCompanyId = useSelector((state) => state.ui.warRoomCompanyId) || "";
  const setSelectedCompanyId = useCallback(
    (companyId) => dispatch(setWarRoomCompanyId(companyId)),
    [dispatch],
  );
  const savedView = useSelector((state) => state.ui.warRoomView);
  const view = WAR_ROOM_VIEWS.some((option) => option.key === savedView) ? savedView : "split";
  const setView = useCallback((next) => dispatch(setWarRoomView(next)), [dispatch]);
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
  const companiesForCheck = companiesData;
  useEffect(() => {
    if (!selectedCompanyId || !Array.isArray(companiesForCheck)) return;
    if (!companiesForCheck.some((company) => companyIdOf(company) === selectedCompanyId)) {
      setSelectedCompanyId("");
    }
  }, [companiesForCheck, selectedCompanyId, setSelectedCompanyId]);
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
    {
      revalidateOnFocus: false,
    },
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
  const [search, setSearch] = useState("");
  const visibleTrucks = trucks;
  const queues = useMemo(() => {
    const split = splitWarRoomTrucks(visibleTrucks);
    const query = search.trim().toLowerCase();
    return {
      toDealer: arrange(split.toDealer, query),
      toFactory: arrange(split.toFactory, query),
      all: [...split.toDealer, ...split.toFactory],
    };
  }, [visibleTrucks, search]);
  // Map markers follow the search, like the queues do.
  const mapTrucks = useMemo(
    () => [
      ...queues.toDealer.map((truck) => ({ ...truck, queue: "dealer" })),
      ...queues.toFactory.map((truck) => ({ ...truck, queue: "factory" })),
    ],
    [queues.toDealer, queues.toFactory],
  );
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


  const connected = socketStatus === "Connected";

  // Clicking a card opens that trip: company → truck → trip are selected together.
  const go = useGo();
  const openTrip = (truck) => {
    // Always land on the Trip info tab, whatever tab was open last time.
    dispatch(setTripTab("overview"));
    go(
      PATHS.trip,
      {
        companyId: truck.companyId,
        truckId: truck.truckIds?.[0] ?? null,
        tripId: truck.tripId,
      },
      { state: { truckNumber: truck.truckNumber } },
    );
  };

  const dealerQueue = (detailed) => (
    <QueueColumn
      title="To Dealer"
      description="Outbound deliveries"
      icon={Store}
      tone={TONES.dealer}
      count={queues.toDealer.length}
      orderKey={queues.toDealer.map((truck) => truck.id).join("|")}
      empty={search ? "No trucks match your search." : "No active, DC-attached trucks are ready for the dealer queue."}
    >
      {queues.toDealer.map((truck) => (
        <div key={truck.id} data-flip-key={truck.id}>
          <DealerCard truck={truck} onOpen={openTrip} detailed={detailed} />
        </div>
      ))}
    </QueueColumn>
  );

  const factoryQueue = (detailed) => (
    <QueueColumn
      title="To Factory"
      description="Inbound returns"
      icon={Factory}
      tone={TONES.factory}
      count={queues.toFactory.length}
      orderKey={queues.toFactory.map((truck) => truck.id).join("|")}
      empty={search ? "No trucks match your search." : "No active, DC-attached trucks are waiting for factory return."}
    >
      {queues.toFactory.map((truck) => (
        <div key={truck.id} data-flip-key={truck.id}>
          <FactoryCard truck={truck} onOpen={openTrip} detailed={detailed} />
        </div>
      ))}
    </QueueColumn>
  );

  return (
    <section className="mx-auto max-w-[1600px]">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">War Room</h1>
          <p className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-500 shadow-sm">
            <span className={`inline-flex items-center gap-1.5 font-semibold ${connected ? "text-green-700" : "text-slate-600"}`}>
              <span className={`size-2 rounded-full ${connected ? "bg-green-600" : "bg-slate-400"}`} />
              {socketStatus}
            </span>
            <span className="text-slate-300">·</span>
            <span>
              Snapshot{" "}
              <span className="font-medium text-slate-700">
                {data?.snapshotAt ? formatWarRoomTime(data.snapshotAt) : "live"}
              </span>
            </span>
            <span className="text-slate-300">·</span>
            <span className="tabular-nums">{eventCounts.location} location events</span>
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 lg:mt-1 lg:w-auto lg:justify-end">
          <label className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
            <span className="sr-only">Search trucks</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Truck, driver, DC, plant…"
              className="h-10 w-full rounded-[6px] border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
            />
          </label>
          <div className="w-full sm:w-52">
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
          <Button className="h-10" variant="secondary" onClick={() => mutate()} loading={isValidating}>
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
        <div className="rounded-[5px] border border-border/70 bg-card px-6 py-16 text-center shadow-card">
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
              className="h-72 animate-pulse rounded-[5px] bg-secondary"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-[5px] border border-border/70 bg-card px-6 py-16 text-center shadow-card">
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
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <StatCard label="Active trips with DC" icon={FileText}>
              <span className="font-display text-2xl font-bold tabular-nums text-slate-900">{queues.all.length}</span>
              {connected && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-600">
                  <span className="size-1.5 rounded-full bg-green-500" />
                  Live
                </span>
              )}
            </StatCard>
            <StatCard label="Outbound · To Dealer" icon={ArrowRight}>
              <span className={`font-display text-2xl font-bold tabular-nums text-slate-900`}>{queues.toDealer.length}</span>
              <span className="text-xs text-slate-500">deliveries</span>
            </StatCard>
            <StatCard label="Inbound · To Factory" icon={ArrowLeft}>
              <span className={`font-display text-2xl font-bold tabular-nums text-slate-900`}>{queues.toFactory.length}</span>
              <span className="text-xs text-slate-500">returns</span>
            </StatCard>
          </div>

          <div className="mb-4">
            <WarRoomViewTabs
              value={view}
              onChange={setView}
              counts={{
                dealer: queues.toDealer.length,
                factory: queues.toFactory.length,
                map: mapTrucks.length,
              }}
            />
          </div>

          {view === "split" && (
            <div className="grid items-stretch gap-5 lg:grid-cols-2">
              {dealerQueue(false)}
              {factoryQueue(false)}
            </div>
          )}
          {view === "dealer" && dealerQueue(true)}
          {view === "factory" && factoryQueue(true)}
          {view === "map" && (
            <WarRoomMap
              trucks={mapTrucks}
              onOpenTrip={openTrip}
            />
          )}
        </>
      )}
    </section>
  );
}
