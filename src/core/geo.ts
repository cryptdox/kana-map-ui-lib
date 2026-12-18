import type { AnyGeometry, BBox, LatLng, LineString, Position, ZoneGeometry } from "./types";

/*
 * Geometry helpers without any map library: kana covers Bangladesh; GeoJSON is [lng, lat], Leaflet is [lat, lng].
 */

/** Where maps start: Dhaka ([lat, lng]). */
export const DHAKA: [number, number] = [23.7806, 90.4];

/** Bangladesh's land ([[south, west], [north, east]]): zooming out stops when it fits the map. */
export const BANGLADESH_BOX: [[number, number], [number, number]] = [
  [20.6, 88.0],
  [26.65, 92.7],
];

/**
 * Every kana map's limits: the view stays inside Bangladesh with a margin (`maxBounds` — the box kana's routing
 * accepts) and zooming out stops when the country fits the map's box, at least `minZoomFloor`, at most `minZoomCeil`.
 */
export const MAP_LIMITS = {
  maxBounds: [
    [20, 87.5],
    [27, 93],
  ] as [[number, number], [number, number]],
  /** 1 = a hard edge: dragging stops at the box */
  maxBoundsViscosity: 1,
  minZoomFloor: 6,
  minZoomCeil: 8,
  maxZoom: 19,
};

/** True when a point is inside the box kana routes in (lat 20–27, lng 87.5–93). */
export const inBangladesh = (lat: number, lng: number) => lat >= 20 && lat <= 27 && lng >= 87.5 && lng <= 93;

/** A route's GeoJSON line as [lat, lng] pairs (Leaflet's order). Empty for null. */
export function lineOf(g: LineString | null | undefined): [number, number][] {
  if (!g) return [];
  const pts = (g.type === "LineString" ? g.coordinates : (g.coordinates as Position[][]).flat()) as Position[];
  return pts.map(([lng, lat]) => [lat, lng]);
}

/** A zone's polygons, each as rings of [lng, lat]. */
export const polygonsOf = (g: ZoneGeometry): Position[][][] => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);

/** [minLng, minLat, maxLng, maxLat] of any GeoJSON geometry (null when it has no points). */
export function bboxOf(g: AnyGeometry | ZoneGeometry | LineString | { type: string; coordinates?: unknown } | null | undefined): BBox | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const walk = (c: unknown) => {
    if (!Array.isArray(c)) return;
    if (typeof c[0] === "number") {
      const [x, y] = c as number[];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    } else c.forEach(walk);
  };
  walk(g?.coordinates);
  return minX === Infinity ? null : [minX, minY, maxX, maxY];
}

/** Metres between two points (haversine). */
export function distanceM(a: LatLng, b: LatLng) {
  const R = 6371008.8;
  const toRad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toRad;
  const dLng = (b.lng - a.lng) * toRad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** "23.75, 90.37" → { lat, lng } (or null). */
export function parseLatLng(s: string): LatLng | null {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(s);
  if (!m) return null;
  const [lat, lng] = [Number(m[1]), Number(m[2])];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

const bnDigits = (s: string) => s.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
const fixed = (v: number, digits: number, lang: "en" | "bn") => {
  const s = v.toFixed(digits);
  return lang === "bn" ? bnDigits(s) : s;
};

/** Metres as "850 m" / "9.3 km" — or "৮৫০ মি" / "৯.৩ কিমি" in Bangla. "—" for null. */
export function formatDistance(m: number | null | undefined, lang: "en" | "bn" = "en") {
  if (m === null || m === undefined || Number.isNaN(m)) return "—";
  if (m < 1000) return lang === "bn" ? `${fixed(Math.round(m), 0, lang)} মি` : `${Math.round(m)} m`;
  return lang === "bn" ? `${fixed(m / 1000, 1, lang)} কিমি` : `${(m / 1000).toFixed(1)} km`;
}

/** Seconds as "1 h 25 min" / "18 min" — or "১ ঘণ্টা ২৫ মিনিট" in Bangla. "—" for null. */
export function formatDuration(seconds: number | null | undefined, lang: "en" | "bn" = "en") {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return "—";
  const m = Math.max(1, Math.round(seconds / 60));
  const h = Math.floor(m / 60);
  if (lang === "bn") return h ? `${bnDigits(String(h))} ঘণ্টা ${bnDigits(String(m % 60))} মিনিট` : `${bnDigits(String(m))} মিনিট`;
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}

/** Digits in the language: "12" → "১২" in Bangla. */
export const formatNumber = (n: number | string, lang: "en" | "bn" = "en") => (lang === "bn" ? bnDigits(String(n)) : String(n));
