/**
 * kana-map/react — map UI for kana: `<KanaMap>` (kana tiles, Bangladesh limits, rotation, compass, your location),
 * layers (markers, routes, areas), `<SearchBox>`, directions, and hooks. Peer dependencies: react, react-dom, leaflet,
 * leaflet-rotate. Import `leaflet/dist/leaflet.css` and `kana-map/style.css` once.
 * @packageDocumentation
 */
export { KanaProvider, useKana, useKanaClient } from "./context";
export type { KanaProviderProps, KanaContextValue } from "./context";
export { KanaMap, MapOverlay, FitBounds, FlyTo } from "./KanaMap";
export type { KanaMapProps, FitBoundsProps, Corner } from "./KanaMap";
export { useMap } from "./map-context";
export type { Follow } from "./map-context";
export { Compass, LocateButton, ScaleBar, MapCard, useBearing, turnTo } from "./controls";
export { UserLocation } from "./UserLocation";
export { Marker, NumberedMarker, Polyline, RouteLine, AreaOutline, Circle, PIN_KINDS, AREA_TONES, pinHtml } from "./layers";
export type { MarkerProps, PolylineProps, RouteLineProps, AreaOutlineProps, CircleProps, PinKind, AreaTone, Point } from "./layers";
export { SearchBox, errorText, MAX_SUGGESTIONS, SEARCH_DELAY_MS } from "./SearchBox";
export type { SearchBoxProps, SearchFn } from "./SearchBox";
export { useDirections, DirectionsPanel, DirectionsLayers, MAX_STOPS } from "./directions";
export type { Directions, DirectionsPoint, DirectionsStart, UseDirectionsOptions } from "./directions";
export { useHitSelection, useFeatureOutline, SelectionLayer, useAsync, AREA_KINDS } from "./selection";
export type { MapSelection } from "./selection";
export { useUserLocation, allowLocation, declineLocation, locateOnce, feedFix, askCompass, getLocationState, setGeolocationAdapter, browserGeolocation, capacitorGeolocation } from "./location";
export type { Fix, LocationState, LocationStatus, GeolocationAdapter, RawPosition, RawGeoError, CapacitorGeolocationPlugin } from "./location";
export { BN_STRINGS, DEFAULT_STRINGS, makeTranslate } from "./i18n";
export type { Translate } from "./i18n";
