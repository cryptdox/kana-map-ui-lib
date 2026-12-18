# Changelog

This file lists every notable change to `kana-map`. It follows [Keep a Changelog](https://keepachangelog.com), and version numbers follow [semver](https://semver.org). Before 1.0, a minor release may break the API; when one does, this file says so.

## Unreleased

## 0.1.0 — 2026-12-18

First release. Not yet published to npm.

### Core (`kana-map`)

- `createKanaClient` covers:
  - geocoding: `search`, `reverse`, `feature`
  - routing: `route` / `directions` (modes, via, alternatives, steps, lang), `matrix`, `optimize`
  - places: list, all, near, get, byExternalRef, create, update, remove, upsert
  - zones: list, all, get, byExternalRef, contains, create, update, setActive, remove, upsert
  - `whoami`, `tilesUrl`, `request`
- Auth modes: public map, API key, bearer token with organization, and app proxy (path mapping, adapters, `fetch` override, extra params).
- Timeouts, a typed `KanaError` (http, rate_limited with Retry-After, timeout, network, aborted, unsupported) and optional retries.
- Helpers: `lineOf`, `bboxOf`, `polygonsOf`, `distanceM`, `inBangladesh`, `parseLatLng`, `formatDistance` / `formatDuration` / `formatNumber` (English and Bangla), `MAP_LIMITS`.

### React (`kana-map/react`)

- `<KanaProvider>`, `<MapOverlay>`, `<FitBounds>`, `<FlyTo>`.
- `<KanaMap>`:
  - kana tiles, falling back to OpenStreetMap
  - Bangladesh limits
  - rotation via leaflet-rotate
  - compass, locate / follow / heading button, scale bar
- Layers: `<Marker>`, `<NumberedMarker>`, `<Polyline>`, `<RouteLine>`, `<AreaOutline>`, `<Circle>`, `<UserLocation>`, `<SelectionLayer>`.
- `<SearchBox>`: debounce plus Enter, keyboard navigation, English and Bangla, search through a proxy.
- Directions: `useDirections`, `<DirectionsPanel>`, `<DirectionsLayers>`.
- Hooks: `useKana`, `useMap`, `useUserLocation`, `useHitSelection`, `useFeatureOutline`. Location helpers support Capacitor.
- `kana-map/style.css`: `--kana-*` variables, dark mode, no visible scrollbars.
