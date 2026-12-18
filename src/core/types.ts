/*
 * The shapes kana's API answers with (kana-api docs/API_REFERENCE.md, sections 13 and 17, and Swagger at /api/docs).
 * Every JSON answer comes in an envelope { success, status, message, data }; the client hands back `data`.
 */

/** A language kana speaks: English or Bangla (names, step instructions, summaries). */
export type Lang = "en" | "bn";

/** A point: latitude and longitude in degrees (WGS 84). */
export interface LatLng {
  lat: number;
  lng: number;
}

/** A GeoJSON position: [lng, lat] (note the order — GeoJSON's, not Leaflet's). */
export type Position = [number, number];

/** A zone's shape: a GeoJSON Polygon or MultiPolygon. */
export type ZoneGeometry = { type: "Polygon"; coordinates: Position[][] } | { type: "MultiPolygon"; coordinates: Position[][][] };

/** Any GeoJSON geometry kana returns for a feature (a search result's shape). */
export type AnyGeometry =
  | { type: "Point"; coordinates: Position }
  | { type: "LineString"; coordinates: Position[] }
  | { type: "MultiLineString"; coordinates: Position[][] }
  | { type: "Polygon"; coordinates: Position[][] }
  | { type: "MultiPolygon"; coordinates: Position[][][] };

/** A route's line: a GeoJSON LineString (or MultiLineString). */
export interface LineString {
  type: "LineString" | "MultiLineString";
  coordinates: Position[] | Position[][];
}

/** [minLng, minLat, maxLng, maxLat] */
export type BBox = [number, number, number, number];

/* ───────── geocoding ───────── */

/** One search result (`GET /api/geocode/search`, `/api/public/search`). */
export interface GeoHit {
  /** kana's id of the feature: `N…` node, `W…` way, `R…` relation, `C…` community contribution */
  id: string;
  name: string;
  nameEn: string | null;
  nameBn: string | null;
  /** place, poi, road, building, admin, address, area, landuse, leisure … */
  kind: string;
  type: string;
  lat: number;
  lng: number;
  upazila: string | null;
  district: string | null;
  division: string | null;
  /** "Gulshan, Dhaka Metropolitan, Dhaka" */
  label: string;
  /** 0…1 */
  confidence: number;
  /** metres from `near`, when it was given */
  distanceM?: number;
  /** false: a community edit kana's staff haven't checked yet (id `C…`) */
  verified?: boolean;
}

/** The answer of a search. */
export interface GeoSearch {
  query: string;
  normalized: string;
  context: string[];
  searched: string;
  items: GeoHit[];
  tookMs: number;
}

/** A name in both languages. */
export interface Named {
  name: string;
  nameEn: string | null;
  nameBn: string | null;
}

/** What's at a point (`GET /api/geocode/reverse`, `/api/public/reverse`). */
export interface Reverse {
  lat: number;
  lng: number;
  road: (Named & { distanceM: number; type: string }) | null;
  place: (Named & { distanceM: number; type: string }) | null;
  poi: (Named & { distanceM: number; kind: string; type: string }) | null;
  upazila: Named | null;
  district: Named | null;
  division: Named | null;
  /** a readable address line: "Road 27, Dhanmondi, Dhaka" */
  addressLine: string | null;
  tookMs: number;
}

/** A search result's shape (`GET /api/geocode/feature/:id`): an area's boundary, a road's line or a point. */
export interface FeatureShape {
  id: string;
  geometry: AnyGeometry;
  bbox: BBox | null;
  name?: string;
  nameEn?: string | null;
  nameBn?: string | null;
  kind?: string;
  type?: string;
  verified?: boolean;
}

/* ───────── routing ───────── */

/** The travel modes kana routes for. */
export const TRAVEL_MODES = ["motorbike", "car", "bicycle", "walk"] as const;
/** A travel mode: `motorbike` (kana's default), `car`, `bicycle`, `walk`. */
export type TravelMode = (typeof TRAVEL_MODES)[number];

/** A point after snapping to the road graph. */
export interface Snapped extends LatLng {
  vertex?: number;
  snapDistanceM?: number;
}

/** One turn-by-turn step: from its maneuver to the next one. */
export interface RouteStep {
  type: "depart" | "turn" | "continue" | "fork" | "roundabout" | "uturn" | "waypoint" | "arrive";
  modifier: "straight" | "slight left" | "left" | "sharp left" | "slight right" | "right" | "sharp right" | "uturn" | null;
  /** "Turn right onto Manik Mia Avenue" (in the asked language) */
  instruction: string;
  road: string;
  ref: string | null;
  distanceM: number;
  durationS: number;
  location: LatLng;
  bearingBefore: number | null;
  bearingAfter: number | null;
  exit?: number;
}

/** One way to go: the main route or an alternative. */
export interface RouteOption {
  distanceM: number;
  durationS: number;
  geometry: LineString | null;
  /** "via Mirpur Road" */
  summary?: string;
  steps?: RouteStep[];
}

/** A route (`GET /api/route`, `/api/public/route`). */
export interface RouteResult extends RouteOption {
  from: Snapped;
  to: Snapped;
  level: number;
  tookMs: number;
  mode?: TravelMode;
  alternatives?: RouteOption[];
  via?: Snapped[];
  legs?: { distanceM: number; durationS: number; summary: string }[];
}

/** What to route. */
export interface RouteQuery {
  from: LatLng;
  to: LatLng;
  /** stops on the way, in order (≤ 10; ≤ 5 on the public API); not with alternatives */
  via?: LatLng[];
  mode?: TravelMode;
  /** 0–2 other routes */
  alternatives?: number;
  /** turn-by-turn steps (kana's default: true) */
  steps?: boolean;
  lang?: Lang;
}

/** A travel-time / distance matrix (`POST /api/route/matrix`). */
export interface MatrixResult {
  points: Snapped[];
  /** metres, [from][to]; null: no route */
  distances: (number | null)[][];
  /** seconds, [from][to]; null: no route */
  durations: (number | null)[][];
  tookMs: number;
}

/** The best visiting order (`POST /api/route/optimize`). */
export interface OptimizeResult {
  /** indexes into `stops`, in the order to visit them */
  order: number[];
  legs: { index: number | null; to: "stop" | "end"; distanceM: number | null; durationS: number | null; cumulativeDistanceM: number; cumulativeDurationS: number }[];
  distanceM: number;
  durationS: number;
  /** the stops in the order given */
  given: { distanceM: number; durationS: number };
  unreachable: number;
  points: { start: Snapped; stops: Snapped[]; end?: Snapped };
  geometry: LineString | null;
  tookMs: number;
}

/** What to optimise. */
export interface OptimizeQuery {
  start: LatLng;
  /** ≤ 50 */
  stops: LatLng[];
  end?: LatLng;
  mode?: TravelMode;
}

/* ───────── an organization's own data (tenant API) ───────── */

/** A page of a list. */
export interface Paged<T> {
  items: T[];
  total: number;
  offset: number;
  limit: number;
}

/** A place's type. */
export type PlaceType = "HUB" | "BRANCH" | "PICKUP" | "ADDRESS" | "OTHER";

/** A place an organization keeps (`/api/places`). */
export interface Place {
  id: string;
  orgId: string;
  name: string;
  type: PlaceType;
  addressLine1: string | null;
  addressLine2: string | null;
  area: string | null;
  city: string | null;
  district: string | null;
  postalCode: string | null;
  country: string;
  /** kana keeps coordinates as decimals: numbers or numeric strings */
  latitude: number | string;
  longitude: number | string;
  externalRef: string | null;
  tags: Record<string, string | number | boolean>;
  createdAt: string;
  updatedAt: string;
  /** metres from the point asked about (a nearby list) */
  distanceM?: number;
}

/** A new place. `type` defaults to OTHER, `country` to BD. */
export interface PlaceInput {
  name: string;
  type?: PlaceType;
  addressLine1?: string | null;
  addressLine2?: string | null;
  area?: string | null;
  city?: string | null;
  district?: string | null;
  postalCode?: string | null;
  country?: string;
  latitude: number;
  longitude: number;
  externalRef?: string | null;
  tags?: Record<string, string | number | boolean>;
}

/** Listing places: by type, text, externalRef, or nearest first around a point. */
export interface PlaceQuery {
  type?: PlaceType;
  search?: string;
  externalRef?: string;
  /** with lng: nearest first, within `radius` metres (default 2000) */
  lat?: number;
  lng?: number;
  radius?: number;
  offset?: number;
  /** ≤ 100 */
  limit?: number;
}

/** A zone (`/api/zones`): a named area with a Polygon / MultiPolygon. */
export interface Zone {
  id: string;
  orgId: string;
  name: string;
  externalRef: string | null;
  isActive: boolean;
  /** missing when listed with `geometry: false` */
  geometry?: ZoneGeometry;
  createdAt: string;
  updatedAt: string;
}

/** A new zone. */
export interface ZoneInput {
  name: string;
  geometry: ZoneGeometry;
  externalRef?: string | null;
  isActive?: boolean;
}

/** Listing zones. */
export interface ZoneQuery {
  /** name or externalRef contains */
  search?: string;
  isActive?: boolean;
  /** false: without the shapes (smaller) */
  geometry?: boolean;
  offset?: number;
  /** ≤ 100 */
  limit?: number;
}

/** The zones containing a point (`GET /api/zones/contains`). */
export interface ZonesAt {
  point: LatLng;
  items: Omit<Zone, "geometry">[];
}

/** Who a key / member is (`GET /api/whoami`). */
export interface WhoAmI {
  orgId: string;
  orgSlug: string;
  role: string;
  scopes: string[] | null;
}
