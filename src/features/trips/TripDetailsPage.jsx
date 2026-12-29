import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { PATHS, ScopedLink, useScope } from "@/app/navigation.jsx";
import useSWR from "swr";
import {
  ArrowLeft,
  Info,
  Lock,
  X,
  Pause,
  Play,
  RefreshCw,
  SkipBack,
  SkipForward,
} from "lucide-react";

import { Button } from "@/shared/components/common/Button.jsx";
import { getClient } from "@/features/clients";
import { TripMap } from "./TripMap.jsx";
import { useTripLiveData } from "./useTripLiveData.js";
import { readUnloadingRecords } from "./unloadingRecords.js";
import { UnloadingEntryTab } from "./UnloadingEntryTab.jsx";
import { RouteDeviationsTab } from "./RouteDeviationsTab.jsx";
import { ReturnFactoryTab } from "./ReturnFactoryTab.jsx";
import { TripInfoTab } from "./TripInfoTab.jsx";
import { DetailRow, formatDate } from "./tripDetailsUi.jsx";
import { setTripTab } from "@/app/store/uiSlice.js";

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


export function TripDetailsPage() {
  const { companyId, tripId, truckId } = useScope();
  const dispatch = useDispatch();
  // The open tab is kept in Redux (not `?tab=` in the URL), so a refresh reopens it.
  const savedTab = useSelector((state) => state.ui.tripTab);
  const location = useLocation();
  const currentTripKey = `${companyId}:${tripId}`;
  const [activeTab, setActiveTab] = useState("overview");
  // The map is built the first time its tab opens, then only hidden, so
  // switching tabs keeps it (and its zoom and trail) instead of rebuilding it.
  const [mapOpened, setMapOpened] = useState(false);
  // Shown when the trip ends while this page is open.
  const [tripEndedNotice, setTripEndedNotice] = useState(false);
  // The closed-trip notice is only for a trip that ended while this page was open.
  const [endedWhileOpen, setEndedWhileOpen] = useState(false);
  useEffect(() => {
    if (!tripEndedNotice) return undefined;
    const timer = window.setTimeout(() => setTripEndedNotice(false), 8000);
    return () => window.clearTimeout(timer);
  }, [tripEndedNotice]);
  useEffect(() => {
    setTripEndedNotice(false);
    setEndedWhileOpen(false);
  }, [currentTripKey]);
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  const openInitialTab = useCallback(
    (loadedTrip) => {
      const closed = loadedTrip.status === "closed" || Boolean(loadedTrip.closedAt);
      setActiveTab(
        savedTab === "deviations"
          ? "deviations"
          : (savedTab === "unloading" || savedTab === "return") && !closed
          ? savedTab
          : savedTab === "map" ||
              (savedTab !== "overview" && loadedTrip.status === "closed")
            ? "map"
            : "overview",
      );
    },
    [savedTab],
  );
  const openTab = (tab) => {
    setActiveTab(tab);
    dispatch(setTripTab(tab));
  };

  const {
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
    retryDetails,
    refresh: refreshMapData,
    refreshing: mapRefreshing,
    refreshError: mapRefreshError,
    gpsLoading,
    gpsHasMore,
    gpsError,
    loadRemainingGps,
  } = useTripLiveData({
    companyId,
    tripId,
    truckNumberHint: location.state?.truckNumber,
    onTripLoaded: openInitialTab,
    onTripEnded: () => {
      setTripEndedNotice(true);
      setEndedWhileOpen(true);
    },
  });

  useEffect(() => {
    setSelectedPoint(null);
    setPlaying(false);
    setPlaybackIndex(0);
    setMapOpened(false);
  }, [currentTripKey]);
  useEffect(() => {
    if (activeTab === "map") setMapOpened(true);
  }, [activeTab, currentTripKey]);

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
  const isClosed = trip?.status === "closed" || Boolean(trip?.closedAt);
  const playbackPoint =
    selectedPoint ||
    (isClosed && orderedGpsPoints.length
      ? orderedGpsPoints[playbackIndex]
      : null);
  const backTruckId = truckId || trip?.truck?._id;
  const showingUnloading = activeTab === "unloading" || activeTab === "return";
  useEffect(() => {
    if (isClosed && showingUnloading) setActiveTab("overview");
  }, [isClosed, showingUnloading]);

  // Live updates carry only the deviation count, not the list: when the count goes past
  // the list, reload the trip once for that count to fetch the new deviations.
  const deviationList = trip?.routeDeviations;
  const deviationTotal = Math.max(Number(trip?.deviationCount) || 0, deviationList?.length ?? 0);
  const pendingReasons = (deviationList ?? []).filter((deviation) => !deviation.reason?.trim()).length;
  const [fetchedForCount, setFetchedForCount] = useState(null);
  useEffect(() => {
    if (!deviationList || deviationTotal <= deviationList.length) return;
    if (fetchedForCount === deviationTotal) return;
    setFetchedForCount(deviationTotal);
    void refreshMapData();
  }, [deviationList, deviationTotal, fetchedForCount, refreshMapData]);

  return (
    <section className="mx-auto max-w-[1440px] space-y-5">
      <div>
        <ScopedLink
          to={backTruckId ? PATHS.truckTrips : PATHS.trucks}
          scope={backTruckId ? { truckId: backTruckId } : undefined}
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent"
        >
          <ArrowLeft className="size-3.5" />
          Back to truck trips
        </ScopedLink>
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
              className={`inline-flex items-center gap-1.5 text-sm font-medium ${isClosed ? "text-muted-foreground" : "text-emerald-600"}`}
            >
              {!isClosed && (
                <span className="size-2 rounded-full bg-emerald-500" />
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
            onClick={retryDetails}
          >
            <RefreshCw />
            Retry
          </Button>
        </div>
      ) : trip ? (
        <>
          {endedWhileOpen && trip.closedAt && (
            <div
              role="status"
              className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 border-l-4 border-l-amber-500 bg-white px-4 py-3 shadow-sm"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-50 text-amber-600">
                <Info className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">This trip is closed</p>
                <p className="mt-0.5 text-sm text-slate-600">
                  It closed on {formatDate(trip.closedAt)}
                  {trip.closedAtFactory?.factoryName ? ` at ${trip.closedAtFactory.factoryName}` : ""}. A new
                  trip has started for {trip.truck?.truckNumber || "this truck"}. Go back to see the new trip's details.
                </p>
              </div>
              <ScopedLink
                to={backTruckId ? PATHS.truckTrips : PATHS.trucks}
                scope={backTruckId ? { truckId: backTruckId } : undefined}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50"
              >
                <ArrowLeft className="size-3.5" />
                Back to truck trips
              </ScopedLink>
            </div>
          )}

          <div className="border-b border-border">
            <nav
              className="flex gap-2 overflow-x-auto"
              aria-label="Trip detail tabs"
            >
              <TabButton
                active={activeTab === "overview"}
                onClick={() => openTab("overview")}
              >
                Trip info
              </TabButton>
              <TabButton
                active={activeTab === "map"}
                onClick={() => openTab("map")}
              >
                Map & Replay
              </TabButton>
              {!isClosed && (
                <TabButton
                  active={activeTab === "unloading"}
                  onClick={() => openTab("unloading")}
                >
                  Unloading
                </TabButton>
              )}
              {!isClosed && (
                <TabButton
                  active={activeTab === "return"}
                  onClick={() => openTab("return")}
                >
                  <span className="inline-flex items-center gap-1.5">
                    Return factory
                    {trip?.unloadingCompleted !== true && (
                      <Lock aria-label="Opens after unloading" className="size-3 text-muted-foreground" />
                    )}
                  </span>
                </TabButton>
              )}
              <TabButton
                active={activeTab === "deviations"}
                onClick={() => openTab("deviations")}
              >
                <span className="inline-flex items-center gap-1.5">
                  Route deviations
                  {deviationTotal > 0 && (
                    <span
                      title={pendingReasons ? `${pendingReasons} need a reason` : "All have a reason"}
                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${pendingReasons ? "bg-amber-100 text-amber-800" : "bg-secondary text-muted-foreground"}`}
                    >
                      {pendingReasons ? `${pendingReasons} / ${deviationTotal}` : deviationTotal}
                    </span>
                  )}
                </span>
              </TabButton>
            </nav>
          </div>

          {activeTab === "overview" && (
            <TripInfoTab
              trip={trip}
              currentLocation={currentLocation}
              isLive={!isClosed}
             
            />
          )}

          {activeTab === "unloading" && !isClosed && (
            <UnloadingEntryTab
              key={currentTripKey}
              trip={trip}
              currentLocation={currentLocation}
              onSubmitted={() => void refreshMapData()}
            />
          )}

          {activeTab === "return" && !isClosed && (
            <ReturnFactoryTab
              key={currentTripKey}
              trip={trip}
              companyId={companyId}
              tripId={tripId}
            />
          )}

          {activeTab === "deviations" && (
            <RouteDeviationsTab
              key={currentTripKey}
              trip={trip}
              tripId={tripId}
              onSaved={() => void refreshMapData()}
            />
          )}

          {mapOpened && (
            <div
              className={`${activeTab === "map" ? "grid" : "hidden"} gap-4`}
            >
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
                  <div className="flex items-center gap-3 text-right text-xs text-muted-foreground">
                    <span>
                    {orderedGpsPoints.length.toLocaleString("en-IN")} GPS points
                    ·{" "}
                    {isClosed
                      ? gpsLoading
                        ? "Loading more…"
                        : gpsHasMore
                          ? "More available"
                          : "History loaded"
                      : "Live WebSocket position"}
                    </span>
                    <button
                      type="button"
                      onClick={() => void refreshMapData()}
                      disabled={mapRefreshing}
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 font-medium text-foreground hover:bg-secondary disabled:opacity-60"
                    >
                      <RefreshCw className={`size-3 ${mapRefreshing ? "animate-spin" : ""}`} />
                      Refresh
                    </button>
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
                  key={currentTripKey}
                  gpsPoints={orderedGpsPoints}
                  unloadingRecords={readUnloadingRecords(trip)}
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
      {tripEndedNotice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[2200] flex w-[min(24rem,calc(100vw-2.5rem))] items-start gap-3 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-xl"
        >
          <Info className="mt-0.5 size-4 shrink-0 text-amber-300" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">This trip has ended</p>
            <p className="mt-0.5 text-xs text-slate-300">
              {trip?.truck?.truckNumber || "The truck"} finished this trip. It is now shown as a completed trip.
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss"
            className="-mr-1 rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            onClick={() => setTripEndedNotice(false)}
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </section>
  );
}