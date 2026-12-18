import { useEffect, useRef } from "react";
import L from "leaflet";
import { lineOf, type LineString, type RouteOption } from "kana-map";
import { useMap } from "./map-context";

/* ───────── markers ───────── */

/** Preset pin kinds: a colour and a glyph each. */
export const PIN_KINDS = {
  hub: { color: "#0097e6", glyph: "🏢" },
  sorting: { color: "#192a56", glyph: "🏭" },
  branch: { color: "#44bd32", glyph: "🏬" },
  pickup: { color: "#44bd32", glyph: "📦" },
  home: { color: "#e84118", glyph: "🏠" },
  merchant: { color: "#9c88ff", glyph: "↩" },
  pin: { color: "#9c88ff", glyph: "📍" },
  area: { color: "#fbc531", glyph: "◎" },
  start: { color: "#44bd32", glyph: "A" },
  end: { color: "#e84118", glyph: "B" },
  stop: { color: "#192a56", glyph: "•" },
  result: { color: "#00a8ff", glyph: "🔎" },
  probe: { color: "#fbc531", glyph: "✚" },
  other: { color: "#718093", glyph: "📍" },
} as const;
/** A preset pin kind. */
export type PinKind = keyof typeof PIN_KINDS;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** A point: { lat, lng } or [lat, lng]. */
export type Point = { lat: number; lng: number } | [number, number];
const ll = (p: Point): [number, number] => (Array.isArray(p) ? p : [p.lat, p.lng]);

/** Props of `<Marker>`. */
export interface MarkerProps {
  position: Point;
  /** a preset colour and glyph (default "pin") */
  kind?: PinKind;
  /** the pin's colour (overrides the kind's) */
  color?: string;
  /** a glyph in the pin (an emoji, a letter); overrides the kind's */
  glyph?: string;
  /** a short label instead of the glyph ("A", "3") — bold, white */
  label?: string | number;
  /** pixels (default 30) */
  size?: number;
  /** faded (done / inactive) */
  muted?: boolean;
  /** a popup's title (and the hover title); a popup shows when there's no onClick and it isn't draggable */
  title?: string;
  subtitle?: string;
  /** show the popup (default: when title / subtitle and no onClick / drag) */
  popup?: boolean;
  /** drag it to move it; onMove gets the new point */
  draggable?: boolean;
  onMove?: (lat: number, lng: number) => void;
  onClick?: () => void;
  zIndexOffset?: number;
  /** extra class on the pin */
  className?: string;
}

/** The pin's HTML (a teardrop with a glyph or label), for your own L.divIcon. */
export function pinHtml({ color, glyph, label, size = 30, muted, className }: { color: string; glyph?: string; label?: string | number; size?: number; muted?: boolean; className?: string }) {
  const inner = label !== undefined && label !== "" ? `<b class="km-pin-label">${esc(String(label))}</b>` : `<span class="km-pin-glyph">${esc(glyph ?? "")}</span>`;
  return `<div class="km-pin${muted ? " km-muted" : ""}${className ? ` ${esc(className)}` : ""}" style="--km-pin:${esc(color)};width:${size}px;height:${size}px">${inner}</div>`;
}

/** A teardrop pin: a preset kind or your colour, a glyph or a short label, a popup, dragging, clicks. */
export function Marker({ position, kind = "pin", color, glyph, label, size = 30, muted, title, subtitle, popup, draggable, onMove, onClick, zIndexOffset, className }: MarkerProps) {
  const map = useMap();
  const ref = useRef<L.Marker | null>(null);
  const cbs = useRef({ onMove, onClick });
  cbs.current = { onMove, onClick };
  const [lat, lng] = ll(position);
  const preset = PIN_KINDS[kind] ?? PIN_KINDS.pin;
  const html = pinHtml({ color: color ?? preset.color, glyph: glyph ?? preset.glyph, label, size, muted, className });

  useEffect(() => {
    const m = L.marker([lat, lng], { keyboard: !!onClick })
      .on("click", (e) => {
        if (!cbs.current.onClick) return;
        L.DomEvent.stopPropagation(e);
        cbs.current.onClick();
      })
      .on("dragend", () => {
        const p = m.getLatLng();
        cbs.current.onMove?.(Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6)));
      })
      .addTo(map);
    ref.current = m;
    return () => void m.remove();
  }, [map]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => void ref.current?.setLatLng([lat, lng]), [lat, lng]);
  useEffect(() => void ref.current?.setIcon(L.divIcon({ html, className: "km-pin-icon", iconSize: [size, size], iconAnchor: [size / 2, size], popupAnchor: [0, -size + 4] })), [html, size]);
  useEffect(() => void ref.current?.setZIndexOffset(zIndexOffset ?? (muted ? -100 : 0)), [zIndexOffset, muted]);
  useEffect(() => {
    const m = ref.current;
    if (!m?.dragging) return;
    if (draggable) m.dragging.enable();
    else m.dragging.disable();
  }, [draggable]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const el = m.getElement();
    if (el) el.title = title ?? "";
    m.unbindPopup();
    const show = popup ?? (!!(title || subtitle) && !onClick && !draggable);
    if (show && (title || subtitle)) m.bindPopup(`<div class="km-popup-title">${esc(title ?? "")}</div>${subtitle ? `<div class="km-popup-sub">${esc(subtitle)}</div>` : ""}`);
  }, [title, subtitle, popup, !!onClick, draggable, html]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** A stop's pin with its number (a run's stops, the directions' stops). `n` is shown in the pin. */
export function NumberedMarker({ n, ...rest }: Omit<MarkerProps, "label"> & { n: number | string }) {
  return <Marker kind="stop" size={34} {...rest} label={n} />;
}

/* ───────── lines ───────── */

/** Props of `<Polyline>`. */
export interface PolylineProps {
  /** [lat, lng] points, or a GeoJSON LineString (kana's route geometry) */
  positions?: [number, number][];
  geometry?: LineString | null;
  color?: string;
  /** pixels (default 5) */
  weight?: number;
  /** 0…1 (default 0.85) */
  opacity?: number;
  dashed?: boolean;
  /** a hover title (sticky tooltip) */
  title?: string;
  /** a click on the line (it doesn't reach the map's onPick) */
  onClick?: () => void;
}

/** A line through points: a route, a trail, straight lines between stops (dashed). */
export function Polyline({ positions, geometry, color = "#0097e6", weight = 5, opacity = 0.85, dashed, title, onClick }: PolylineProps) {
  const map = useMap();
  const pts = positions ?? lineOf(geometry);
  const key = pts.length ? `${pts.length}:${pts[0]}:${pts[pts.length - 1]}` : "";
  const cb = useRef(onClick);
  cb.current = onClick;
  useEffect(() => {
    if (pts.length < 2) return;
    const line = L.polyline(pts, { color, weight, opacity, dashArray: dashed ? "6 8" : undefined, interactive: !!onClick || !!title, className: "km-line" });
    if (onClick) line.on("click", (e) => (L.DomEvent.stopPropagation(e), cb.current?.()));
    if (title) line.bindTooltip(esc(title), { sticky: true });
    line.addTo(map);
    return () => void line.remove();
  }, [map, key, color, weight, opacity, dashed, title, !!onClick]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Props of `<RouteLine>`. */
export interface RouteLineProps {
  /** a kana route (RouteResult / RouteOption), with its alternatives when it has them */
  route?: (RouteOption & { alternatives?: RouteOption[] }) | null;
  /** or just a line */
  geometry?: LineString | null;
  positions?: [number, number][];
  /** draw the route's alternatives under it, lighter (default true) */
  alternatives?: boolean;
  /** which option is chosen: 0 = the route, 1… = its alternatives (default 0) */
  selected?: number;
  /** a click on an alternative picks it */
  onSelect?: (index: number) => void;
  /** a title per option (the tooltip on alternatives) */
  titleOf?: (o: RouteOption, index: number) => string;
  color?: string;
  altColor?: string;
  weight?: number;
  /** a white casing under the line (default true) */
  casing?: boolean;
}

/** A route on the map: the chosen line on top (with a casing), the alternatives lighter under it (clickable). */
export function RouteLine({ route, geometry, positions, alternatives = true, selected = 0, onSelect, titleOf, color = "#0097e6", altColor = "#718093", weight = 6, casing = true }: RouteLineProps) {
  const options: RouteOption[] = route ? [route, ...(alternatives ? route.alternatives ?? [] : [])] : [];
  const chosen = options[selected] ?? options[0];
  const main = chosen ? lineOf(chosen.geometry) : positions ?? lineOf(geometry);
  return (
    <>
      {options.map((o, k) => (k === selected ? null : <Polyline key={`alt${k}`} geometry={o.geometry} color={altColor} weight={weight} opacity={0.55} onClick={onSelect && (() => onSelect(k))} title={titleOf?.(o, k)} />))}
      {casing && <Polyline positions={main} color="#ffffff" weight={weight + 4} opacity={0.9} />}
      <Polyline positions={main} color={color} weight={weight} opacity={0.95} />
    </>
  );
}

/* ───────── areas ───────── */

/** The built-in looks of an area. */
export const AREA_TONES: Record<"normal" | "muted" | "hit" | "selected" | "zone" | "warn", L.PathOptions> = {
  normal: { color: "#0097e6", weight: 2, fillColor: "#00a8ff", fillOpacity: 0.15 },
  muted: { color: "#718093", weight: 1.5, fillColor: "#718093", fillOpacity: 0.06, dashArray: "4 4" },
  hit: { color: "#44bd32", weight: 3, fillColor: "#4cd137", fillOpacity: 0.3 },
  selected: { color: "#9c88ff", weight: 3, fillColor: "#9c88ff", fillOpacity: 0.25 },
  zone: { color: "#e1b12c", weight: 2, fillColor: "#fbc531", fillOpacity: 0.2 },
  warn: { color: "#e8590c", weight: 3, dashArray: "5 4", fillColor: "#e8590c", fillOpacity: 0.12 },
};
/** An area's tone. */
export type AreaTone = keyof typeof AREA_TONES;

/** Props of `<AreaOutline>`. */
export interface AreaOutlineProps {
  /** a GeoJSON geometry (Polygon, MultiPolygon, a line, a point), a Feature or a FeatureCollection */
  data: unknown;
  /** a built-in look (default "normal") */
  tone?: AreaTone;
  /** your own look, over the tone's */
  style?: L.PathOptions;
  /** per feature of a collection (an inactive area paler, say) */
  styleFeature?: (properties: Record<string, unknown> | null) => L.PathOptions | undefined;
  /** a popup's text (or per feature: `properties.name`) */
  name?: string;
  onClick?: () => void;
  /** takes clicks / hover (default: when it has a name or onClick) */
  interactive?: boolean;
}

/** An area's outline and light fill (a coverage area, a search result's boundary, a zone). Points become dots. */
export function AreaOutline({ data, tone = "normal", style, styleFeature, name, onClick, interactive }: AreaOutlineProps) {
  const map = useMap();
  const cb = useRef(onClick);
  cb.current = onClick;
  const key = data ? JSON.stringify(data).length + ":" + JSON.stringify(data).slice(0, 200) : "";
  const look = JSON.stringify([tone, style]);
  useEffect(() => {
    if (!data) return;
    const base = { ...AREA_TONES[tone], ...style };
    const layer = L.geoJSON(data as never, {
      style: (f) => ({ ...base, ...styleFeature?.((f?.properties as Record<string, unknown>) ?? null) }),
      pointToLayer: (_p, at) => L.circleMarker(at, { ...base, radius: 7, fillOpacity: 0.85 }),
      interactive: interactive ?? (!!name || !!onClick),
      onEachFeature: (f, l) => {
        const n = name ?? ((f.properties as { name?: string } | null)?.name || undefined);
        if (n && !onClick) l.bindPopup(esc(n));
      },
    });
    if (onClick) layer.on("click", (e) => (L.DomEvent.stopPropagation(e), cb.current?.()));
    layer.addTo(map);
    return () => void layer.remove();
  }, [map, key, look, name, !!onClick, interactive]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Props of `<Circle>`. */
export interface CircleProps {
  center: Point;
  radiusM: number;
  color?: string;
  dashed?: boolean;
  fillOpacity?: number;
}

/** A circle in metres (an approximate area when its shape isn't known, a geofence). */
export function Circle({ center, radiusM, color = "#00a8ff", dashed, fillOpacity = 0.1 }: CircleProps) {
  const map = useMap();
  const [lat, lng] = ll(center);
  useEffect(() => {
    const c = L.circle([lat, lng], { radius: radiusM, color, weight: 2, fillOpacity, dashArray: dashed ? "6 6" : undefined, interactive: false }).addTo(map);
    return () => void c.remove();
  }, [map, lat, lng, radiusM, color, dashed, fillOpacity]);
  return null;
}
