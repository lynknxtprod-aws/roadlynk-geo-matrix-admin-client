# RoadLynk Admin — React application

Standalone React application built with Vite, React Router, Tailwind CSS, Axios, SWR, Leaflet, React Leaflet, Leaflet Geoman and Lucide icons.

## Factory and geofencing workflow

- Open a company, then its Clients page.
- Open a client's Factories list. Select a factory card to open its overview.
- The factory overview shows factory details and all saved geofencing shapes.
- Use **Edit factory** only for factory profile fields.
- Use **Draw geofence / Edit geofencing** to open the map editor.
- The map editor supports polygon, rectangle, circle and line drawing, plus edit, move, remove and undo interactions.
- Rectangle drawings are stored as polygon geometry because the current backend zone contract supports `line`, `polygon` and `circle`.
- All shapes are saved together through the existing `PUT /companies/:companyId/clients/:clientId/factories/:factoryId/zone` endpoint as `{ shapes: [...] }`.
- Geofencing remains a single factory-level `zone.shapes` configuration; the UI displays each saved shape as an individual area.

Map tiles are provided by OpenStreetMap. The map requires an internet connection to load tiles.

## Design system

- IBM Plex Sans for application UI and Poppins for the RoadLynk wordmark.
- Neutral near-white background, white cards, charcoal text and muted secondary text.
- Existing RoadLynk red accent gradient, OKLCH design tokens, rounded cards, subtle borders and shadows.
- Existing logo asset and collapsible sidebar pattern.

## API conventions

Components use feature-level API modules and the shared `api` / `http` client from `src/shared/api/http.js`. Local development calls `/api/*` on the dev server and Vite's proxy forwards it unchanged to `API_PROXY_TARGET` (defaults to `http://localhost:3000`). Production hosting must provide an equivalent reverse proxy for `/api/*`, or configure `VITE_API_BASE_URL` and enable the appropriate backend CORS policy.

## Run locally

```bash
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5001.

Build for production with:

```bash
npm run build
```

## Distance Configurator / Lanes

- Open **Distance Configurator** from a company's workspace and select a client to view that client's configured lanes.
- Each lane connects one factory to one dealer belonging to the same client. The backend enforces one lane per factory/dealer pair.
- Lane creation requires both endpoints to have GPS coordinates, a SAP distance in kilometres, and a selected truck route.
- Route alternatives come from the backend: `POST /api/companies/:companyId/lanes/routes/calculate` with `{ origin: { lat, lng }, destination: { lat, lng } }`. The backend calls the Google Routes API with its own key (`GOOGLE_MAPS_API_KEY` on the server) and returns up to three routes. The UI draws them on Google Maps (`VITE_GOOGLE_MAPS_API_KEY`) and saves the selected road distance, estimated duration, route option and geometry through the lane API.
- SAP distance is a separate business value; it is not overwritten by the calculated road distance.
- The call lives in `src/features/lanes/routing/routing.service.js`, so pages don't depend on the route provider.
