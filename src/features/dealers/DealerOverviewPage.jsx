import { useEffect, useState } from "react";
import useSWR from "swr";
import { AdvancedMarker, Circle, InfoWindow, Map, useMap } from "@vis.gl/react-google-maps";
import { Crosshair, MapPin, Pencil, Phone, Radius, RefreshCw, UserRound } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";

import { getDealer } from "./dealers.api.js";
import { dealerCoordinates, formatDealerAddress } from "./dealers.domain.js";
import { useClient } from "@/features/clients";
import { CodeBadge } from "@/shared/components/common/CodeBadge.jsx";
import { formatPhoneDisplay } from "@/shared/utils/formatPhone.js";
import { GoogleMapsProvider, GOOGLE_MAPS_MAP_ID } from "@/shared/lib/maps/GoogleMapsProvider.jsx";
import { circleCorners, fitMapToPoints } from "@/shared/lib/maps/mapGeometry.js";

/** Fits the map to the dealer's zone circle. */
function MapBounds({ point, radiusMeters }) {
  const map = useMap();
  useEffect(() => {
    fitMapToPoints(map, circleCorners(point, radiusMeters), { padding: 28, maxZoom: 16 });
  }, [map, point?.lat, point?.lng, radiusMeters]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Dealer marker plus the circular zone, whose radius comes from the parent client. */
function DealerMapPreview({ dealer, point, zoneKm }) {
  const radiusMeters = Number(zoneKm) * 1000;
  const hasRadius = Number.isFinite(radiusMeters) && radiusMeters > 0;
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Location</h2>
          <p className="mt-0.5 text-xs text-slate-500">The zone radius comes from the client's settings.</p>
        </div>
        {hasRadius && (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
            <Radius className="size-3.5" />
            {zoneKm} km zone
          </span>
        )}
      </div>

      {point && hasRadius ? (
        <div className="overflow-hidden rounded-[6px] border border-slate-200">
          <GoogleMapsProvider fallbackClassName="h-[340px]">
            <Map
              className="h-[340px] w-full"
              mapId={GOOGLE_MAPS_MAP_ID}
              defaultCenter={point}
              defaultZoom={13}
              gestureHandling="cooperative"
              streetViewControl={false}
              clickableIcons={false}
              onClick={() => setInfoOpen(false)}
            >
              <MapBounds point={point} radiusMeters={radiusMeters} />
              <Circle
                center={point}
                radius={radiusMeters}
                strokeColor="#dc2626"
                strokeWeight={2}
                fillColor="#ef4444"
                fillOpacity={0.12}
                clickable={false}
              />
              <AdvancedMarker position={point} title={dealer.dealerName} onClick={() => setInfoOpen((open) => !open)}>
                <span className="block size-3.5 rounded-full border-2 border-white bg-red-600 shadow-md" />
              </AdvancedMarker>
              {infoOpen && (
                <InfoWindow position={point} pixelOffset={[0, -8]} onCloseClick={() => setInfoOpen(false)}>
                  <strong>{dealer.dealerName}</strong>
                </InfoWindow>
              )}
            </Map>
          </GoogleMapsProvider>
        </div>
      ) : (
        <div className="py-14 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-400">
            <MapPin className="size-6" />
          </span>
          <p className="mt-3 text-sm font-bold text-slate-900">{!point ? "No GPS point yet" : "Client zone radius not set"}</p>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
            {!point ? "Edit the dealer and add latitude and longitude to show it on the map." : "Set the client's zone radius to draw the dealer's zone."}
          </p>
        </div>
      )}
    </section>
  );
}

const secondaryButton =
  "inline-flex items-center gap-2 rounded-[6px] border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50";

/** One dealer: its details, then its location and zone. Navigation back is in the breadcrumb. */
export function DealerOverviewPage() {
  const { companyId, clientId, dealerId } = useParams();
  const location = useLocation();
  const basePath = `/companies/${encodeURIComponent(companyId)}/clients/${encodeURIComponent(clientId)}/dealers`;

  const {
    data: dealer,
    error,
    isLoading,
    mutate,
  } = useSWR(
    ["dealer", companyId, clientId, dealerId],
    ([, company, client, id]) => getDealer(company, client, id),
  );
  const {
    data: client,
    error: clientError,
    isLoading: clientLoading,
    mutate: mutateClient,
  } = useClient(companyId, clientId);

  const point = dealerCoordinates(dealer);
  const clientName = client?.clientName || location.state?.clientName;

  if (isLoading || clientLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5" aria-busy="true">
        <div className="h-16 animate-pulse rounded-[6px] bg-slate-100" />
        <div className="h-80 animate-pulse rounded-[6px] bg-slate-100" />
      </div>
    );
  }

  if (error || !dealer) {
    return (
      <div className="mx-auto max-w-lg px-6 py-14 text-center">
        <p className="text-sm font-bold text-slate-900">{error ? "Couldn't load this dealer" : "Dealer not found"}</p>
        <p className="mt-1 text-xs text-slate-500">{error?.message || "It may have been removed, or the link is incorrect."}</p>
        <div className="mt-5 flex justify-center gap-3">
          {error && (
            <button type="button" className={secondaryButton} onClick={() => mutate()}>
              <RefreshCw className="size-4" />
              Try again
            </button>
          )}
          <Link to={basePath} state={{ clientName }} className={secondaryButton}>
            Back to dealers
          </Link>
        </div>
      </div>
    );
  }

  const address = formatDealerAddress(dealer.address);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Details */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{dealer.dealerName}</h1>
            <CodeBadge code={dealer.dealerCode} />
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
            {dealer.contactPerson && (
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="size-3.5 shrink-0 text-slate-400" />
                {dealer.contactPerson}
              </span>
            )}
            {dealer.phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="size-3.5 shrink-0 text-slate-400" />
                <span className="font-mono">{formatPhoneDisplay(dealer.phone)}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0 text-slate-400" />
              {address || "No address"}
            </span>
            {point && (
              <span className="inline-flex items-center gap-1.5">
                <Crosshair className="size-3.5 shrink-0 text-slate-400" />
                <span className="font-mono">{`${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`}</span>
              </span>
            )}
          </div>
        </div>
        <Link to={`${basePath}/${encodeURIComponent(dealerId)}/edit`} state={{ clientName }} className={secondaryButton}>
          <Pencil className="size-4" />
          Edit
        </Link>
      </header>

      {clientError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">Couldn't load the client's zone radius: {clientError.message}</p>
          <button type="button" className={secondaryButton} onClick={() => mutateClient()}>
            <RefreshCw className="size-4" />
            Retry
          </button>
        </div>
      ) : (
        <DealerMapPreview dealer={dealer} point={point} zoneKm={client?.zoneKm} />
      )}
    </div>
  );
}
