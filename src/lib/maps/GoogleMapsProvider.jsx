import { APIProvider } from "@vis.gl/react-google-maps";

export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? "";
// Google's demo Map ID works for local development; set a real one in .env.local.
export const GOOGLE_MAPS_MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";

/**
 * Loads the Google Maps JavaScript API for its children. Mount it around the
 * pages that need a map (not the whole app) so other pages do not pay the load.
 */
export function GoogleMapsProvider({ children, fallbackClassName = "h-[560px]" }) {
  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div className={`grid place-items-center bg-secondary/40 p-6 text-center ${fallbackClassName}`}>
        <div className="max-w-sm">
          <p className="text-sm font-semibold">Google Maps is not configured</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Add <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to <code className="font-mono">.env.local</code> and restart the dev server.
          </p>
        </div>
      </div>
    );
  }

  return <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>{children}</APIProvider>;
}
