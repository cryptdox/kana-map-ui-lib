import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import L from "leaflet";
import "./rotate-types";
import { BANGLADESH_BOX, DHAKA, MAP_LIMITS, OSM_TILES_URL } from "kana-map";
import { useKana } from "./context";
import { MapContext, MapUiContext, useMap, type Follow } from "./map-context";
import { Compass, LocateButton } from "./controls";
import { UserLocation } from "./UserLocation";

/** A corner of the map. */
export type Corner = "topleft" | "topright" | "bottomleft" | "bottomright";

/** Props of `<KanaMap>`. */
export interface KanaMapProps {
  /** classes of the map's box — give it a height ("h-72 w-full rounded-2xl", or your own CSS) */
  className?: string;
  style?: CSSProperties;
  /** where it starts ([lat, lng]; default Dhaka) */
  center?: [number, number];
  /** the starting zoom (default 12) */
  zoom?: number;
  /** turning the map: two fingers, Shift + wheel, dragging the compass (default true; leaflet-rotate) */
  rotate?: boolean;
  /** the compass (N / E / S / W; উ / পূ / দ / প in Bangla) — tap faces north (default true) */
  compass?: boolean;
  /** the viewer's location: blue dot, accuracy circle, heading cone, the locate / follow button (default true) */
  locate?: boolean;
  /** a scale bar, bottom left (default false) */
  scale?: boolean;
  /** Leaflet's + / − buttons and where (default "topleft"); false for none */
  zoomControl?: Corner | false;
  /** zoom with the mouse wheel (default false: the page scrolls) */
  scrollWheelZoom?: boolean;
  /** Bangladesh's limits: the view stays inside the country, zooming out stops when it fits (default true) */
  limits?: boolean;
  /** the tile URL template (default: the provider's) */
  tilesUrl?: string;
  /** a cache-buster for the tiles (they changed) */
  tilesVersion?: string | number;
  /** fall back to OpenStreetMap's tiles when kana's don't load (default: the provider's, true) */
  osmFallback?: boolean;
  /** a click on the map gives the point (rounded to 6 decimals) */
  onPick?: (lat: number, lng: number) => void;
  /** a crosshair cursor: the map waits for a click */
  picking?: boolean;
  /** right-click or a long press: the point and the screen position (for a menu) */
  onContextMenu?: (lat: number, lng: number, x: number, y: number) => void;
  /** the view after every move: [minLng, minLat, maxLng, maxLat] and the zoom */
  onView?: (bbox: [number, number, number, number], zoom: number) => void;
  /** the Leaflet map once it exists */
  onMap?: (map: L.Map) => void;
  /** pixels kept free above the controls (a floating search bar) and below the cards (a bottom sheet) */
  uiTop?: number;
  uiBottom?: number;
  /** the map's accessible name */
  label?: string;
  /** layers and overlays: `<Marker>`, `<RouteLine>`, `<AreaOutline>`, `<FitBounds>`, `<MapOverlay>` … */
  children?: ReactNode;
}

let rotateLoad: Promise<boolean> | null = null;
/** leaflet-rotate patches the global L: give it this Leaflet, then load it (once). */
function loadRotate() {
  return (rotateLoad ??= (async () => {
    try {
      const g = globalThis as unknown as { L?: typeof L };
      if (!g.L) g.L = L;
      // @ts-ignore — leaflet-rotate ships no types (see rotate-types.ts)
      await import("leaflet-rotate");
      return true;
    } catch {
      return false; // not installed: the map works, without turning
    }
  })());
}

/**
 * A Leaflet map with kana's tiles (OpenStreetMap's when they fail), Bangladesh's limits, rotation, the compass, the
 * viewer's location and the locate / follow button. Put layers inside it.
 *
 * ```tsx
 * <KanaMap className="h-80 rounded-2xl" onPick={(lat, lng) => setPin({ lat, lng })}>
 *   {pin && <Marker position={pin} kind="home" />}
 *   <FitBounds points={pin ? [pin] : []} />
 * </KanaMap>
 * ```
 */
export function KanaMap(props: KanaMapProps) {
  const { className, style, center, zoom = 12, rotate = true, scrollWheelZoom = false, limits = true, label, children } = props;
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [rotateLoaded, setRotateLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    let m: L.Map | null = null;
    (async () => {
      const turned = rotate ? await loadRotate() : false;
      if (!alive || !box.current) return;
      m = L.map(box.current, {
        center: center ?? DHAKA,
        zoom,
        zoomControl: false,
        scrollWheelZoom,
        maxZoom: MAP_LIMITS.maxZoom,
        ...(limits && { minZoom: MAP_LIMITS.minZoomFloor, maxBounds: L.latLngBounds(MAP_LIMITS.maxBounds), maxBoundsViscosity: MAP_LIMITS.maxBoundsViscosity }),
        ...(turned && { rotate: true, bearing: 0, touchRotate: true, shiftKeyRotate: true, rotateControl: false }),
      });
      (box.current as unknown as { kanaMap?: L.Map }).kanaMap = m; // scripted checks and debugging
      setRotateLoaded(turned);
      setMap(m);
    })();
    return () => {
      alive = false;
      m?.remove();
      setMap(null);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!map) return;
    if (scrollWheelZoom) map.scrollWheelZoom.enable();
    else map.scrollWheelZoom.disable();
  }, [map, scrollWheelZoom]);

  return (
    <div ref={box} className={["km-map", props.picking ? "km-picking" : "", className ?? ""].join(" ")} style={style} role="region" aria-label={label ?? "Map"}>
      {map && (
        <MapContext.Provider value={map}>
          <MapInner {...props} rotates={rotate && rotateLoaded} />
          {children}
        </MapContext.Provider>
      )}
    </div>
  );
}

function MapInner({ rotates, compass = true, locate = true, scale, zoomControl = "topleft", limits = true, tilesUrl, tilesVersion, osmFallback, onPick, onContextMenu, onView, onMap, uiTop = 0, uiBottom = 0 }: KanaMapProps & { rotates: boolean }) {
  const map = useMap();
  const kana = useKana();
  const [follow, setFollow] = useState<Follow>("off");
  const ui = useMemo(() => ({ follow, setFollow, rotates }), [follow, rotates]);
  const cb = useRef({ onPick, onContextMenu, onView, onMap });
  cb.current = { onPick, onContextMenu, onView, onMap };

  useEffect(() => cb.current.onMap?.(map), [map]);

  // turning on / off (north up when off)
  useEffect(() => {
    if (!map._rotate) return;
    const h = [map.touchRotate, map.shiftKeyRotate];
    if (rotates) h.forEach((x) => x?.enable());
    else {
      h.forEach((x) => x?.disable());
      map.setBearing(0);
    }
  }, [map, rotates]);

  // zooming out stops when Bangladesh fits the box (re-measured when the box changes)
  useEffect(() => {
    if (!limits) return;
    const fit = () => {
      const size = map.getSize();
      if (!size.x || !size.y) return;
      const z = map.getBoundsZoom(L.latLngBounds(BANGLADESH_BOX), false);
      map.setMinZoom(Math.min(MAP_LIMITS.minZoomCeil, Math.max(MAP_LIMITS.minZoomFloor, z)));
    };
    fit();
    map.on("resize", fit);
    return () => void map.off("resize", fit);
  }, [map, limits]);

  // Leaflet measures its box once: tell it when the box changes (a modal, a panel, phone rotation)
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);

  // clicks, the context menu, the view
  useEffect(() => {
    const round = (n: number) => Number(n.toFixed(6));
    const click = (e: L.LeafletMouseEvent) => cb.current.onPick?.(round(e.latlng.lat), round(e.latlng.lng));
    const ctx = (e: L.LeafletMouseEvent) => {
      if (!cb.current.onContextMenu) return;
      e.originalEvent?.preventDefault();
      const r = map.getContainer().getBoundingClientRect();
      cb.current.onContextMenu(round(e.latlng.lat), round(e.latlng.lng), r.left + e.containerPoint.x, r.top + e.containerPoint.y);
    };
    const view = () => {
      if (!cb.current.onView) return;
      const b = map.getBounds();
      cb.current.onView([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], map.getZoom());
    };
    map.on("click", click);
    map.on("contextmenu", ctx);
    map.on("moveend", view);
    view();
    return () => void map.off("click", click).off("contextmenu", ctx).off("moveend", view);
  }, [map]);

  // + / − and the scale bar
  useEffect(() => {
    if (!zoomControl) return;
    const c = L.control.zoom({ position: zoomControl }).addTo(map);
    return () => void c.remove();
  }, [map, zoomControl]);
  useEffect(() => {
    if (!scale) return;
    const c = L.control.scale({ position: "bottomleft", imperial: false }).addTo(map);
    return () => void c.remove();
  }, [map, scale]);

  return (
    <MapUiContext.Provider value={ui}>
      <Tiles url={tilesUrl ?? kana.tilesUrl} version={tilesVersion} fallback={osmFallback ?? kana.osmFallback} />
      {locate && <UserLocation />}
      {(compass || locate) && (
        <MapOverlay className="km-controls" style={uiTop ? { top: uiTop + 10 } : undefined}>
          {compass && <Compass />}
          {locate && <LocateButton cardsBottom={uiBottom} />}
        </MapOverlay>
      )}
    </MapUiContext.Provider>
  );
}

/** kana's tiles; after 3 failures with nothing loaded, OpenStreetMap's. */
function Tiles({ url, version, fallback }: { url: string; version?: string | number; fallback: boolean }) {
  const map = useMap();
  const [osm, setOsm] = useState(false);
  const kanaUrl = version ? `${url}${url.includes("?") ? "&" : "?"}v=${version}` : url;
  const use = osm ? OSM_TILES_URL : kanaUrl;
  useEffect(() => {
    const stats = { ok: 0, bad: 0 };
    const layer = L.tileLayer(use, {
      maxZoom: 19,
      maxNativeZoom: 18,
      attribution: `&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors${osm ? "" : " · kana"}`,
    })
      .on("tileload", () => void stats.ok++)
      .on("tileerror", () => {
        if (++stats.bad >= 3 && stats.ok === 0 && !osm && fallback) setOsm(true);
      })
      .addTo(map);
    return () => void layer.remove();
  }, [map, use, osm, fallback]);
  return null;
}

/**
 * React content over the map (inside its box, above the tiles): clicks and the wheel stay out of the map. Place it
 * with your own classes, or the built-in `km-overlay-*` ones (`km-overlay-top`, `km-overlay-bottom`).
 */
export function MapOverlay({ className, style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  const map = useMap();
  const [el] = useState(() => document.createElement("div"));
  useEffect(() => {
    map.getContainer().appendChild(el);
    L.DomEvent.disableClickPropagation(el);
    L.DomEvent.disableScrollPropagation(el);
    return () => el.remove();
  }, [map, el]);
  useEffect(() => {
    el.className = `km-overlay ${className ?? ""}`;
    el.removeAttribute("style");
    Object.assign(el.style, style ?? {});
  });
  return createPortal(children, el);
}

/** Props of `<FitBounds>`. */
export interface FitBoundsProps {
  /** points to keep in view ([lat, lng] or { lat, lng }) */
  points?: ([number, number] | { lat: number; lng: number })[];
  /** GeoJSON geometries / features to keep in view (areas, lines) */
  geometries?: unknown[];
  /** circles to keep in view */
  circles?: { lat: number; lng: number; radiusM: number }[];
  /** refit only when this changes (default: whenever the points / shapes change) */
  fitKey?: string;
  /** pixels around (default 30) */
  padding?: number;
  /** extra pixels covered at the top / bottom / left (a floating bar, a bottom sheet, a side panel) */
  padTop?: number;
  padBottom?: number;
  padLeft?: number;
  /** the closest zoom when fitting several (default 16) */
  maxZoom?: number;
  /** the zoom for a single point (default 15; the map doesn't zoom out to it) */
  singleZoom?: number;
}

/** Keeps points, shapes and circles in view: fits them when they (or `fitKey`) change. */
export function FitBounds({ points = [], geometries = [], circles = [], fitKey, padding = 30, padTop = 0, padBottom = 0, padLeft = 0, maxZoom = 16, singleZoom = 15 }: FitBoundsProps) {
  const map = useMap();
  const pts = points.map((p) => (Array.isArray(p) ? p : ([p.lat, p.lng] as [number, number])));
  const key = fitKey ?? [...pts.map(([a, b]) => `${a.toFixed(4)},${b.toFixed(4)}`), ...circles.map((c) => `${c.lat},${c.lng},${c.radiusM}`), geometries.length, JSON.stringify(geometries).length].join("|");
  useEffect(() => {
    const bounds = L.latLngBounds(pts);
    circles.forEach((c) => bounds.extend(L.latLng(c.lat, c.lng).toBounds(c.radiusM * 2)));
    geometries.forEach((g) => {
      if (!g) return;
      try {
        const b = L.geoJSON(g as never).getBounds();
        if (b.isValid()) bounds.extend(b);
      } catch {
        /* not GeoJSON */
      }
    });
    if (!bounds.isValid()) return;
    map.invalidateSize();
    if (pts.length === 1 && !circles.length && !geometries.length) map.setView(pts[0], Math.max(map.getZoom(), singleZoom));
    else map.fitBounds(bounds, { paddingTopLeft: [padding + padLeft, padding + padTop], paddingBottomRight: [padding, padding + padBottom], maxZoom });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Moves the map to a point when it changes (a row picked in a list, a step of the directions). */
export function FlyTo({ to, zoom = 16 }: { to: [number, number] | { lat: number; lng: number } | null | undefined; zoom?: number }) {
  const map = useMap();
  const p = to ? (Array.isArray(to) ? to : ([to.lat, to.lng] as [number, number])) : null;
  useEffect(() => {
    if (p) map.setView(p, Math.max(map.getZoom(), zoom));
  }, [map, p?.[0], p?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
