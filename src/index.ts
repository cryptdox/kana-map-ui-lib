/**
 * kana-map — core entry: a typed client for kana (Cryptdox's map service for Bangladesh) and geometry helpers.
 * Framework-free: no React, no Leaflet, no DOM — Node.js 18+ backends and browsers.
 *
 * The map UI lives in `kana-map/react`.
 * @packageDocumentation
 */
export { createKanaClient, queryString, shapeOf, OSM_TILES_URL, TENANT_PATHS, PUBLIC_PATHS } from "./core/client";
export type { KanaClient, KanaClientOptions, KanaEndpoint, KanaAdapters, Fetcher, RetryOptions, CallOptions, RequestOptions, QueryValue } from "./core/client";
export { KanaError, isKanaError, isRateLimited } from "./core/errors";
export type { KanaErrorCode } from "./core/errors";
export { DHAKA, BANGLADESH_BOX, MAP_LIMITS, inBangladesh, lineOf, polygonsOf, bboxOf, distanceM, parseLatLng, formatDistance, formatDuration, formatNumber } from "./core/geo";
export { TRAVEL_MODES } from "./core/types";
export type * from "./core/types";
