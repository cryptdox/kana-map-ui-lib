import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import type { AnyGeometry, BBox, FeatureShape, GeoHit, KanaClient } from "kana-map";
import { useKana } from "./context";
import { useMap } from "./map-context";
import { AreaOutline, Marker } from "./layers";
import { MapCard } from "./controls";
import { MapOverlay } from "./KanaMap";
import { PinIcon, ShapesIcon } from "./icons";

/** A small async state: the latest call wins; older answers are dropped (and aborted). */
export function useAsync<T>(fn: ((signal: AbortSignal) => Promise<T>) | null, deps: unknown[]) {
  const [s, setS] = useState<{ data: T | undefined; error: unknown; loading: boolean }>({ data: undefined, error: null, loading: false });
  useEffect(() => {
    if (!fn) return void setS((x) => (x.loading ? { ...x, loading: false } : x));
    const ctl = new AbortController();
    setS((x) => ({ ...x, loading: true, error: null }));
    fn(ctl.signal).then(
      (data) => !ctl.signal.aborted && setS({ data, error: null, loading: false }),
      (error) => !ctl.signal.aborted && setS((x) => ({ data: x.data, error, loading: false }))
    );
    return () => ctl.abort();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return s;
}

const shapeCache = new Map<string, FeatureShape | null>();

/**
 * A search result's shape (kana's `/geocode/feature/:id`): an area's boundary, a road's line, or null. Cached.
 */
export function useFeatureOutline(id: string | null | undefined, client?: KanaClient | null) {
  const kana = useKana();
  const c = client ?? kana.client;
  const key = c && id ? `${c.who}|${id}|${kana.lang}` : null;
  const s = useAsync<FeatureShape | null>(
    key && c && id
      ? async (signal) => {
          if (shapeCache.has(key)) return shapeCache.get(key)!;
          const r = await c.feature(id, { signal, lang: kana.lang });
          if (shapeCache.size > 200) shapeCache.clear();
          shapeCache.set(key, r);
          return r;
        }
      : null,
    [key]
  );
  return { shape: key ? s.data ?? null : null, loading: s.loading, error: s.error };
}

/**
 * What the viewer picked (a search result): a point gets a pin; an area (a district, a park, a building) its boundary
 * — outline and light fill — and the map fits it. `geometry` may come later; until then the point shows.
 */
export interface MapSelection {
  id: string;
  lat: number;
  lng: number;
  name: string;
  subtitle?: string;
  geometry?: AnyGeometry | null;
  bbox?: BBox | null;
  onClose?: () => void;
}

/** Kinds that usually have an area (their boundary shows when picked). */
export const AREA_KINDS = new Set(["admin", "building", "area", "landuse", "leisure"]);

/**
 * A picked search result as the map's selection: its point at once (a pin and a name card), then — when kana knows its
 * shape — the area's boundary, and the map fits it. `select(null)` clears it (the card's close button too).
 */
export function useHitSelection(client?: KanaClient | null) {
  const { t } = useKana();
  const [hit, setHit] = useState<GeoHit | null>(null);
  const { shape, loading } = useFeatureOutline(hit?.id, client);
  const selection = useMemo<MapSelection | null>(
    () =>
      hit && {
        id: hit.id,
        lat: hit.lat,
        lng: hit.lng,
        name: hit.name,
        subtitle: [t(hit.kind), hit.upazila, hit.district].filter((v, i, a) => v && a.indexOf(v) === i && v !== hit.name).join(" · "),
        geometry: shape?.geometry ?? null,
        bbox: shape?.bbox ?? null,
        onClose: () => setHit(null),
      },
    [hit, shape, t]
  );
  return { hit, select: setHit, selection, loadingShape: loading };
}

const isShape = (s: MapSelection) => !!s.geometry && s.geometry.type !== "Point";

/** Draws a selection: a pin or an area's outline, fits it, and shows its name card (`card`, default on). */
export function SelectionLayer({ selection: s, card = true, padBottom = 0, padLeft = 0, cardsBottom = 0 }: { selection: MapSelection | null | undefined; card?: boolean; padBottom?: number; padLeft?: number; cardsBottom?: number }) {
  const map = useMap();
  const shape = !!s && isShape(s);
  const pads = useRef({ padBottom, padLeft });
  pads.current = { padBottom, padLeft };
  useEffect(() => {
    if (!s) return;
    const { padBottom: pb, padLeft: pl } = pads.current;
    map.invalidateSize();
    if (shape) {
      const b = s.bbox ? L.latLngBounds([s.bbox[1], s.bbox[0]], [s.bbox[3], s.bbox[2]]) : L.geoJSON(s.geometry as never).getBounds();
      if (b.isValid()) return void map.fitBounds(b, { paddingTopLeft: [40 + pl, 40], paddingBottomRight: [40, 110 + pb], maxZoom: 17 });
    }
    const z = Math.max(map.getZoom(), 16);
    map.setView(pb || pl ? map.unproject(map.project([s.lat, s.lng], z).add([-pl / 2, pb / 2]), z) : [s.lat, s.lng], z);
  }, [map, s?.id, shape]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return null;
  return (
    <>
      {shape ? <AreaOutline data={s.geometry} tone="normal" style={{ weight: 3, opacity: 0.95, fillOpacity: 0.14 }} interactive={false} /> : <Marker position={s} kind="end" glyph="●" size={34} zIndexOffset={900} />}
      {card && (
        <MapOverlay className="km-cards" style={cardsBottom ? { bottom: cardsBottom + 24 } : undefined}>
          <MapCard onClose={s.onClose}>
            <div className="km-selection" data-selection={s.id} data-shape={shape ? s.geometry!.type : "Point"}>
              {shape ? <ShapesIcon className="km-brand" /> : <PinIcon className="km-brand" />}
              <div className="km-min0">
                <p className="km-card-title km-truncate">{s.name}</p>
                {s.subtitle && <p className="km-card-text km-truncate">{s.subtitle}</p>}
              </div>
            </div>
          </MapCard>
        </MapOverlay>
      )}
    </>
  );
}
