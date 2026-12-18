import { createContext, useContext } from "react";
import type * as L from "leaflet";

/** The Leaflet map of the nearest `<KanaMap>`. */
export const MapContext = createContext<L.Map | null>(null);

/** The Leaflet map of the enclosing `<KanaMap>` (for your own layers). Throws outside one. */
export function useMap(): L.Map {
  const m = useContext(MapContext);
  if (!m) throw new Error("useMap() and kana-map's layers must be inside <KanaMap>");
  return m;
}

/** How the locate button follows the viewer. */
export type Follow = "off" | "centred" | "follow" | "heading";

/** State shared by the compass and the locate button of one map. */
export interface MapUiState {
  follow: Follow;
  setFollow: (f: Follow | ((f: Follow) => Follow)) => void;
  /** may the map turn (rotate prop, leaflet-rotate loaded) */
  rotates: boolean;
}
export const MapUiContext = createContext<MapUiState | null>(null);
