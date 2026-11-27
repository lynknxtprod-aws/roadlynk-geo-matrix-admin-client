# RoadLynk frontend migration — working plan

## Source design analysis
The supplied frontend uses Tailwind CSS 3 utilities as its main styling format. `app/globals.css` contains a compact token layer rather than a large collection of hand-written component styles. The palette is neutral light gray/white with charcoal foreground, muted gray secondary text and a red accent gradient. The shared font pairing is IBM Plex Sans for UI and Poppins for the logo. Cards use rounded-xl corners, subtle borders and soft shadows. The sidebar is a hover-expanding icon rail that can be pinned open and becomes a drawer on mobile.

We will preserve this visual language and keep Tailwind as the styling format. We will not introduce CSS Modules, styled-components or a component library during migration.

## New application decisions
- Framework: React 19 + Vite (standalone SPA; no Next.js runtime).
- Routing: React Router.
- API: Axios through one shared configured instance.
- Server state: SWR retained where its caching/revalidation is useful.
- Maps: Leaflet / React Leaflet / Geoman retained.
- Styling: Tailwind CSS 3 + the original CSS variables/tokens.
- Feature structure: each module owns its API functions, hooks, pages, forms and components.

## API code conventions
1. Components never call Axios directly.
2. Components never construct endpoint URLs.
3. Every feature has a focused `*.api.js` module.
4. All requests use the shared Axios client.
5. Normalize errors once into `ApiError`, preserving HTTP status and backend `missing`, `invalid` and `duplicate` fields.
6. Keep response mapping at the API boundary; components consume predictable domain objects.
7. Use `AbortSignal` / Axios cancellation for requests whose component can unmount or whose query changes.
8. Keep company and resource IDs URL-encoded.
9. Do not put secrets in `VITE_*` variables; Vite variables are browser-visible.

## Module-by-module implementation order
0. Foundation: Vite app, routes, shell, tokens, Axios, error handling, shared UI.
1. Companies: list, create, edit, validation, company workspace selection.
2. Clients: list/create/detail; factories and dealers nested under clients.
3. Factory zones and map drawing.
4. Trucks: list, create, fleet locations endpoint and truck status.
5. Trip history: new truck trip-history endpoint with page-based pagination.
6. Trip details: trip detail endpoint, cursor-based GPS history, route and journey map.
7. Drivers.
8. Distance Configurator / lanes.
9. Delivery Challans, aligned with the backend DC lifecycle rules.
10. WebSocket live fleet tracking after REST screens are stable.
11. Tests, responsive/accessibility pass and production deployment configuration.

## Backend alignment rules
- Treat NestJS DTOs and service rules as authoritative; frontend validation is only for fast feedback.
- Use the approved route snapshot stored on a trip, not the current mutable Lane route.
- Preserve GeoJSON coordinate order `[lng, lat]` at API boundaries and convert to `{lat, lng}` only for map/UI components.
- Trip history uses page/limit pagination; GPS history uses `nextCursor` cursor pagination.
- DC edit/void controls must follow the finalized backend lifecycle contract.
- Keep WebSocket company-room isolation and resync behaviour aligned with the backend implementation.
- Authentication/roles are deferred to the agreed final hardening phase and must not block the initial module migration.

## Current scaffold scope
Implemented: Vite + React entry point, React Router, Tailwind tokens, responsive shell/sidebar starter, Axios client, normalized `ApiError`, companies list API/view, toast provider, health indicator and route placeholders.

Not yet migrated: trip screens, complete maps, WebSocket and tests. Delivery Challans are now implemented against the supplied DC backend module.

## Phase 1 — Companies module
- Migrated the companies list UI from the supplied Next.js frontend to React Router.
- Added search across company name, company code, owner, email and phone.
- Added create and edit forms, including address / coordinates / both modes and browser geolocation.
- Preserved the original backend payload contract: `POST /api/companies` and minimal `PATCH /api/companies/:id`.
- Added company overview/workspace landing page. The company collection remains the source for company detail lookup because the supplied frontend contract has no get-by-id endpoint.
- Added field validation and mapping for backend `missing` / `invalid` errors.
- Shared Axios instance remains the only HTTP client used by feature API modules.

## Distance Configurator / Lanes — initial implementation
- Added company-level client selection and client-scoped lane listing, create, overview and edit screens.
- Preserved the backend contract at `/api/companies/:companyId/lanes`, including `clientId` filtering, pagination and the existing create/update payload shape.
- Added a provider adapter for Valhalla truck routing. It requests the main route plus up to two alternatives and normalizes the selected route into the backend's `{ distanceMeters, durationSeconds, via, option, optionsCount, points }` request shape.
- SAP distance remains separate from Valhalla road distance.
- Route geometry is kept as `{lat, lng}` in the UI and submitted as points; the backend remains responsible for converting it into GeoJSON `[lng, lat]`.
- The routing adapter is intentionally isolated to support a later Google Routes API migration.


## Delivery Challans — initial implementation
- Added company-scoped DC listing with backend pagination and optional `clientId` filtering.
- Added DC creation using the existing clients, client factories/dealers, trucks and drivers APIs. Factory and dealer options are scoped to the selected client.
- The create payload is limited to `truckId`, `driverId`, `clientId`, `factoryId`, `dealerId`, `tonnage` and `bags`; DC numbering and snapshot resolution remain backend-owned.
- Added DC detail view with the saved truck, driver, client, factory, dealer, load quantities and distance snapshot.
- Added quantity-only updates (`tonnage`, `bags`); reference snapshots are presented as immutable after creation.
- Added reason-required void action. The backend remains authoritative for active-trip and dealer-geofence lifecycle checks.
- No invoice, payment, rate, loading, PDF or other fields/endpoints are assumed because they are not part of the supplied DC backend contract.
