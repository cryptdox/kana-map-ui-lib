import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import L from "leaflet";
import { MAP_LIMITS } from "kana-map";
import { useKana } from "./context";
import { MapUiContext, useMap, type Follow, type MapUiState } from "./map-context";
import { allowLocation, askCompass, declineLocation, useUserLocation } from "./location";
import { LoaderIcon, LocateIcon, LocateOffIcon, Navigation2Icon, NavigationIcon, XIcon } from "./icons";
import { MapOverlay } from "./KanaMap";

/** The map's bearing (degrees, clockwise), live. */
export function useBearing() {
  const map = useMap();
  const [b, setB] = useState(() => (map._rotate ? map.getBearing() : 0));
  useEffect(() => {
    if (!map._rotate) return;
    const on = () => setB(map.getBearing());
    map.on("rotate", on);
    return () => void map.off("rotate", on);
  }, [map]);
  return b;
}

/** Turns the map to a bearing in ~250 ms (the short way round). */
export function turnTo(map: L.Map, to: number) {
  if (!map._rotate) return;
  const from = map.getBearing();
  const delta = ((((to - from) % 360) + 540) % 360) - 180;
  if (Math.abs(delta) < 0.5) return map.setBearing(to);
  const start = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / 250);
    map.setBearing(from + delta * (1 - (1 - k) * (1 - k)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function useUi(): MapUiState {
  const ui = useContext(MapUiContext);
  const [follow, setFollow] = useState<Follow>("off");
  return ui ?? { follow, setFollow, rotates: true };
}

/**
 * The compass: N / E / S / W (উ / পূ / দ / প in Bangla) turning with the map. A tap faces north; dragging it sideways
 * (or ← / → on the keyboard) turns the map. Rendered by `<KanaMap compass>`; use it in your own `<MapOverlay>` too.
 */
export function Compass({ className }: { className?: string }) {
  const { t } = useKana();
  const map = useMap();
  const ui = useUi();
  const bearing = useBearing();
  const rotates = ui.rotates && !!map._rotate;
  const drag = useRef<{ x: number; b: number; moved: boolean } | null>(null);
  const north = () => {
    if (ui.follow === "heading") ui.setFollow("follow");
    turnTo(map, 0);
  };
  const letters: [string, number][] = [
    [t("N"), 0],
    [t("E"), 90],
    [t("S"), 180],
    [t("W"), 270],
  ];
  return (
    <button
      type="button"
      className={`km-btn km-compass ${className ?? ""}`}
      title={rotates ? t("Compass — tap to face north; drag it, use two fingers or Shift + scroll to turn the map") : t("North is up")}
      aria-label={bearing ? t("Turn the map to face north") : t("North is up")}
      data-bearing={Math.round(bearing)}
      onPointerDown={(e) => {
        if (!rotates) return;
        drag.current = { x: e.clientX, b: map.getBearing(), moved: false };
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
          /* a synthetic event */
        }
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        if (Math.abs(dx) > 3) d.moved = true;
        if (d.moved) map.setBearing(d.b + dx);
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (d?.moved) return;
        north();
      }}
      onPointerCancel={() => (drag.current = null)}
      onClick={(e) => {
        // a keyboard "click" (no pointer): face north
        if (e.detail === 0) north();
      }}
      onKeyDown={(e) => {
        if (!rotates) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") (e.preventDefault(), map.setBearing(map.getBearing() + (e.key === "ArrowLeft" ? -15 : 15)));
      }}
    >
      <svg viewBox="0 0 44 44" width="44" height="44" style={{ transform: `rotate(${bearing}deg)` }} aria-hidden>
        <circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" strokeOpacity=".15" />
        <path d="M22 9 L26 22 L22 20 L18 22 Z" fill="var(--kana-north, #e84118)" />
        <path d="M22 35 L26 22 L22 24 L18 22 Z" fill="currentColor" opacity=".35" />
        {letters.map(([s, deg]) => {
          const r = (deg * Math.PI) / 180;
          const [x, y] = [22 + Math.sin(r) * 15.5, 22 - Math.cos(r) * 15.5];
          return (
            <text key={deg} x={x} y={y} textAnchor="middle" dominantBaseline="central" transform={`rotate(${-bearing} ${x} ${y})`} fontSize={deg === 0 ? 8 : 6.5} fontWeight={deg === 0 ? 800 : 600} fill={deg === 0 ? "var(--kana-north, #e84118)" : "currentColor"} style={{ fontFamily: "inherit" }}>
              {s}
            </text>
          );
        })}
      </svg>
    </button>
  );
}

const inBounds = (lat: number, lng: number) => L.latLngBounds(MAP_LIMITS.maxBounds).contains([lat, lng]);

/** A small card over the bottom of the map. */
export function MapCard({ children, onClose, tone = "plain" }: { children: ReactNode; onClose?: () => void; tone?: "plain" | "warn" }) {
  const { t } = useKana();
  return (
    <div role="status" className={`km-card${tone === "warn" ? " km-card-warn" : ""}`}>
      {children}
      {onClose && (
        <button type="button" onClick={onClose} className="km-card-close" aria-label={t("Close")}>
          <XIcon />
        </button>
      )}
    </div>
  );
}

/**
 * The locate button: a tap centres on the viewer, a second follows, a third (with a compass) turns the map with the
 * phone. Asks politely first (a card), explains a refusal, says when the viewer is outside Bangladesh. Rendered by
 * `<KanaMap locate>`.
 */
export function LocateButton({ className, cardsBottom = 0 }: { className?: string; cardsBottom?: number }) {
  const { t } = useKana();
  const map = useMap();
  const ui = useUi();
  const { follow, setFollow } = ui;
  const rotates = ui.rotates && !!map._rotate;
  const loc = useUserLocation(true);
  const [card, setCard] = useState<"blocked" | "unavailable" | "outside" | null>(null);
  const asked = useRef(false);
  const pending = useRef(false);
  const fix = loc.fix;

  useEffect(() => {
    if (loc.status === "blocked" && asked.current) setCard("blocked");
    if (loc.status === "on" && (card === "blocked" || card === "unavailable")) setCard(null);
  }, [loc.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // moving the map by hand ends following
  useEffect(() => {
    const stop = () => setFollow((f) => (f === "off" ? f : "off"));
    map.on("dragstart", stop);
    return () => void map.off("dragstart", stop);
  }, [map, setFollow]);

  useEffect(() => {
    if (!fix) return;
    if (pending.current || follow === "follow" || follow === "heading") {
      const first = pending.current;
      pending.current = false;
      if (!inBounds(fix.lat, fix.lng)) return (setCard("outside"), setFollow("off"));
      if (first) map.setView([fix.lat, fix.lng], Math.max(map.getZoom(), 16), { animate: false });
      else if (!(map as unknown as { _animatingZoom?: boolean })._animatingZoom) map.panTo([fix.lat, fix.lng], { animate: true, duration: 0.5 }); // don't cut a zoom short
    }
  }, [fix, follow, map, setFollow]);
  useEffect(() => {
    if (follow === "heading" && loc.heading != null && map._rotate) map.setBearing((360 - loc.heading) % 360);
  }, [follow, loc.heading, map]);

  const tap = () => {
    if (loc.status === "unavailable") return setCard("unavailable");
    if (loc.status === "ask" || loc.status === "off" || loc.status === "blocked") {
      asked.current = true;
      pending.current = true;
      setFollow("centred");
      setCard(null);
      void askCompass();
      return allowLocation();
    }
    if (!fix) return void (pending.current = true);
    if (!inBounds(fix.lat, fix.lng)) return setCard("outside");
    const next: Follow = follow === "off" ? "centred" : follow === "centred" ? "follow" : follow === "follow" && loc.heading != null && rotates ? "heading" : follow === "heading" ? "follow" : "centred";
    if (follow === "heading") turnTo(map, 0);
    if (next === "heading") void askCompass();
    setFollow(next);
    map.setView([fix.lat, fix.lng], Math.max(map.getZoom(), next === "centred" ? 16 : 17), { animate: false });
  };

  const status = loc.status;
  const off = status === "blocked" || status === "unavailable";
  const Icon = off ? LocateOffIcon : follow === "heading" ? Navigation2Icon : follow === "follow" ? NavigationIcon : LocateIcon;
  const title = status === "blocked" ? t("Location is blocked — tap to try again") : status === "unavailable" ? t("Your location isn't available here") : follow === "off" ? t("Show my location") : follow === "centred" ? t("Follow me") : follow === "follow" && loc.heading != null && rotates ? t("Turn the map with my phone") : t("Centre on me");
  const showAsk = status === "ask" && !asked.current;

  return (
    <>
      <button
        type="button"
        onClick={tap}
        className={`km-btn km-locate${follow !== "off" && fix ? " km-active" : ""}${off ? " km-off" : ""} ${className ?? ""}`}
        title={title}
        aria-label={title}
        aria-pressed={follow !== "off"}
        data-follow={follow}
        data-status={status}
      >
        {status === "starting" && follow !== "off" ? <LoaderIcon className="km-spin" /> : <Icon className={follow === "follow" || follow === "heading" ? "km-filled" : undefined} />}
      </button>
      {(showAsk || card) && (
        <MapOverlay className="km-cards" style={cardsBottom ? { bottom: cardsBottom + 24 } : undefined}>
          {showAsk && (
            <MapCard onClose={() => declineLocation()}>
              <p className="km-card-title">{t("Show where you are on the map?")}</p>
              <p className="km-card-text">{t("Your location stays on this device — for the blue dot and to centre the map on you. It isn't sent or saved.")}</p>
              <div className="km-card-actions">
                <button type="button" onClick={tap} className="km-button km-button-primary">
                  {t("Allow location")}
                </button>
                <button type="button" onClick={() => declineLocation()} className="km-button">
                  {t("Not now")}
                </button>
              </div>
            </MapCard>
          )}
          {card === "blocked" && (
            <MapCard tone="warn" onClose={() => setCard(null)}>
              <p className="km-card-title">{t("Location is blocked")}</p>
              <p className="km-card-text">{t("Your browser or phone said no. Allow location for this site (the lock or settings icon by the address, or the app's permissions on the phone), then try again.")}</p>
              <div className="km-card-actions">
                <button type="button" onClick={tap} className="km-button km-button-primary">
                  {t("Try again")}
                </button>
              </div>
            </MapCard>
          )}
          {card === "unavailable" && (
            <MapCard tone="warn" onClose={() => setCard(null)}>
              <p className="km-card-title">{t("Your location isn't available here")}</p>
              <p className="km-card-text">{t("Browsers share your location only over HTTPS (or on localhost).")}</p>
            </MapCard>
          )}
          {card === "outside" && (
            <MapCard tone="warn" onClose={() => setCard(null)}>
              <p className="km-card-title">{t("You're outside Bangladesh")}</p>
              <p className="km-card-text">{t("This map covers Bangladesh only.")}</p>
            </MapCard>
          )}
        </MapOverlay>
      )}
    </>
  );
}

/** A scale bar (metres / km) — the same as `<KanaMap scale>`. */
export function ScaleBar({ position = "bottomleft" }: { position?: L.ControlPosition }) {
  const map = useMap();
  useEffect(() => {
    const c = L.control.scale({ position, imperial: false }).addTo(map);
    return () => void c.remove();
  }, [map, position]);
  return null;
}
