import { useEffect, useSyncExternalStore } from "react";

/*
 * Where the viewer is, for every map at once (the blue dot): one shared watch while at least one map that shows it is
 * on screen. The browser's geolocation (HTTPS or localhost only), or Capacitor's Geolocation plugin in a native app.
 * Positions stay in the browser — nothing is sent anywhere.
 *
 * Asking: the first map shows a polite card ("why") before the browser's own prompt; the answer is remembered in this
 * browser: "on" (watch whenever a map shows), "off" (Not now — the locate button asks again), "blocked" (refused —
 * a card explains how to allow it). Heading: the device's compass (deviceorientationabsolute / webkitCompassHeading),
 * else the GPS course while moving.
 */

/** A position. */
export interface Fix {
  lat: number;
  lng: number;
  /** metres (the accuracy circle's radius) */
  accuracy: number;
  /** ms since 1970 */
  at: number;
}

/** Where the location stands. */
export type LocationStatus =
  /** never asked: maps offer the card */
  | "ask"
  /** "Not now": no card; the locate button asks again */
  | "off"
  /** waiting for the first position (or the permission prompt) */
  | "starting"
  | "on"
  /** the browser / phone refused */
  | "blocked"
  /** no geolocation here (an old browser, plain http on another host, a server) */
  | "unavailable";

/** The shared location state. */
export interface LocationState {
  status: LocationStatus;
  fix: Fix | null;
  /** degrees clockwise from north, or null */
  heading: number | null;
  /** the last error message */
  error: string | null;
}

/** A raw position from a geolocation source. */
export interface RawPosition {
  lat: number;
  lng: number;
  accuracy: number;
  at: number;
  heading?: number | null;
  speed?: number | null;
}
/** A geolocation error ({ code: 1 } = permission denied, as the browser's). */
export interface RawGeoError {
  code?: number;
  message?: string;
}

/** A source of positions: the browser's, Capacitor's, or a test stub. */
export interface GeolocationAdapter {
  /** can it work here at all */
  available(): boolean;
  /** starts watching; returns the stop function */
  watch(onPosition: (p: RawPosition) => void, onError: (e: RawGeoError) => void): Promise<() => void> | (() => void);
  /** one position now */
  current(opts?: { timeoutMs?: number; maximumAgeMs?: number }): Promise<RawPosition>;
}

const WATCH_OPTS = { enableHighAccuracy: true, timeout: 20_000, maximumAge: 5_000 };
const fromCoords = (p: { coords: { latitude: number; longitude: number; accuracy: number; heading?: number | null; speed?: number | null }; timestamp: number }): RawPosition => ({
  lat: p.coords.latitude,
  lng: p.coords.longitude,
  accuracy: p.coords.accuracy,
  at: p.timestamp,
  heading: p.coords.heading ?? null,
  speed: p.coords.speed ?? null,
});

/** The browser's geolocation (navigator.geolocation; HTTPS or localhost). */
export function browserGeolocation(): GeolocationAdapter {
  return {
    available: () => typeof navigator !== "undefined" && !!navigator.geolocation && (typeof window === "undefined" || window.isSecureContext !== false),
    watch(onPosition, onError) {
      const id = navigator.geolocation.watchPosition((p) => onPosition(fromCoords(p)), onError, WATCH_OPTS);
      return () => navigator.geolocation.clearWatch(id);
    },
    current: (opts = {}) =>
      new Promise((ok, no) => navigator.geolocation.getCurrentPosition((p) => ok(fromCoords(p)), no, { enableHighAccuracy: true, timeout: opts.timeoutMs ?? 10_000, maximumAge: opts.maximumAgeMs ?? 0 })),
  };
}

/** The parts of `@capacitor/geolocation`'s plugin this uses. */
export interface CapacitorGeolocationPlugin {
  checkPermissions(): Promise<{ location: string; coarseLocation?: string }>;
  requestPermissions(o?: { permissions: string[] }): Promise<{ location: string; coarseLocation?: string }>;
  watchPosition(o: object, cb: (pos: { coords: { latitude: number; longitude: number; accuracy: number; heading?: number | null; speed?: number | null }; timestamp: number } | null, err?: unknown) => void): Promise<string>;
  clearWatch(o: { id: string }): Promise<void>;
  getCurrentPosition(o?: object): Promise<{ coords: { latitude: number; longitude: number; accuracy: number; heading?: number | null; speed?: number | null }; timestamp: number }>;
}

/**
 * Capacitor's Geolocation plugin (`import { Geolocation } from "@capacitor/geolocation"`) — asks for the permission
 * natively, keeps working where the WebView's own geolocation doesn't.
 */
export function capacitorGeolocation(plugin: CapacitorGeolocationPlugin): GeolocationAdapter {
  const granted = (p: { location: string; coarseLocation?: string } | null) => !!p && (p.location === "granted" || p.coarseLocation === "granted");
  const ensure = async () => {
    const p = await plugin.checkPermissions().catch(() => null);
    if (granted(p)) return;
    const asked = await plugin.requestPermissions({ permissions: ["location", "coarseLocation"] });
    if (!granted(asked)) throw { code: 1, message: "permission denied" };
  };
  return {
    available: () => true,
    async watch(onPosition, onError) {
      await ensure();
      const id = await plugin.watchPosition(WATCH_OPTS, (pos, err) => {
        if (err) return onError(err as RawGeoError);
        if (pos) onPosition(fromCoords(pos));
      });
      return () => void plugin.clearWatch({ id });
    },
    async current(opts = {}) {
      await ensure();
      return fromCoords(await plugin.getCurrentPosition({ enableHighAccuracy: true, timeout: opts.timeoutMs ?? 10_000, maximumAge: opts.maximumAgeMs ?? 0 }));
    },
  };
}

/** Capacitor's plugin when the app runs natively and registered it (window.Capacitor.Plugins.Geolocation). */
function detectCapacitor(): GeolocationAdapter | null {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean; Plugins?: { Geolocation?: CapacitorGeolocationPlugin } } }).Capacitor;
  return cap?.isNativePlatform?.() && cap.Plugins?.Geolocation ? capacitorGeolocation(cap.Plugins.Geolocation) : null;
}

let adapter: GeolocationAdapter | null = null;
const source = () => (adapter ??= detectCapacitor() ?? browserGeolocation());

/** Sets where positions come from (Capacitor's plugin, a stub in tests). Restarts a running watch. */
export function setGeolocationAdapter(a: GeolocationAdapter) {
  adapter = a;
  const was = state?.status;
  stop();
  if (state) state = { ...state, status: initialStatus() };
  if (was === "on" || was === "starting") void startWatch();
  emit();
}

/* ── the shared state ── */
const KEY = "kana-map.location";
type Remembered = "on" | "off" | "blocked" | null;
const remembered = (): Remembered => {
  try {
    return (globalThis.localStorage?.getItem(KEY) as Remembered) ?? null;
  } catch {
    return null;
  }
};
const remember = (v: "on" | "off" | "blocked") => {
  try {
    globalThis.localStorage?.setItem(KEY, v);
  } catch {
    /* private mode */
  }
};
function initialStatus(): LocationStatus {
  if (typeof window === "undefined" || !source().available()) return "unavailable";
  const r = remembered();
  return r === "on" ? "starting" : r === "off" ? "off" : r === "blocked" ? "blocked" : "ask";
}

let state: LocationState | null = null;
const current = () => (state ??= { status: initialStatus(), fix: null, heading: null, error: null });
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const set = (patch: Partial<LocationState>) => {
  state = { ...current(), ...patch };
  emit();
};
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

/* ── the watch ── */
let users = 0;
let stopWatch: (() => void) | null = null;
let course: number | null = null;
let compass: number | null = null;

const onFix = (p: RawPosition) => {
  course = p.heading != null && !Number.isNaN(p.heading) && (p.speed ?? 0) > 0.7 ? p.heading : null;
  set({ status: "on", fix: { lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)), accuracy: Math.max(1, p.accuracy || 0), at: p.at || Date.now() }, heading: compass ?? course, error: null });
  if (remembered() !== "on") remember("on");
};
const onError = (e: RawGeoError) => {
  const denied = e?.code === 1 || /denied|permission|not authori/i.test(e?.message ?? "");
  if (denied) {
    remember("blocked");
    stop();
    set({ status: "blocked", error: null });
  } else if (!current().fix) set({ error: e?.message ?? "no position" });
};

async function startWatch() {
  if (stopWatch || !source().available()) return;
  set({ status: current().fix ? "on" : "starting" });
  let cancelled = false;
  stopWatch = () => void (cancelled = true);
  try {
    const stopFn = await source().watch(onFix, onError);
    if (cancelled) return stopFn();
    stopWatch = stopFn;
    startCompass();
  } catch (e) {
    stopWatch = null;
    onError(e as RawGeoError);
  }
}
function stop() {
  stopWatch?.();
  stopWatch = null;
  stopCompass();
}

/* ── the compass ── */
let compassOn = false;
const onOrientation = (e: DeviceOrientationEvent) => {
  const ios = (e as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
  const h = ios ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null);
  if (h == null || Number.isNaN(h)) return;
  const turn = (typeof screen !== "undefined" && screen.orientation?.angle) || 0;
  const next = Math.round((h + turn + 360) % 360);
  if (compass === null || Math.abs(next - compass) >= 2) {
    compass = next;
    set({ heading: compass });
  }
};
const orientationEvent = () => (typeof window !== "undefined" && "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation");
function startCompass() {
  if (compassOn || typeof window === "undefined") return;
  compassOn = true;
  window.addEventListener(orientationEvent(), onOrientation as EventListener);
}
function stopCompass() {
  if (!compassOn) return;
  compassOn = false;
  window.removeEventListener(orientationEvent(), onOrientation as EventListener);
  compass = null;
}

/** iOS asks for the compass separately, and only on a tap: call this from one. */
export async function askCompass() {
  if (typeof window === "undefined") return;
  const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  if (D?.requestPermission) await D.requestPermission().catch(() => undefined);
  startCompass();
}

/** A position from elsewhere (the app's own tracking, a background service): the blue dot moves with it too. */
export function feedFix(p: RawPosition) {
  onFix(p);
}

/** Turns the location on (from "Allow", the locate button, "Try again"): the browser / phone asks if it must. */
export function allowLocation() {
  if (!source().available()) return;
  remember("on");
  stop();
  void startWatch();
}

/** "Not now": remembered; the locate button asks again. */
export function declineLocation() {
  remember("off");
  stop();
  set({ status: "off" });
}

/** The shared location state, outside React. */
export const getLocationState = () => current();

/**
 * The viewer's location: the shared state, and a watch while any component using it with `active` is mounted (and
 * the person said yes before).
 */
export function useUserLocation(active = true): LocationState {
  useEffect(() => {
    if (!active) return;
    users++;
    const s = current().status;
    if (s === "starting" || s === "on") void startWatch();
    return () => {
      if (--users === 0) stop();
    };
  }, [active]);
  return useSyncExternalStore(subscribe, current, current);
}

/** The position once (a form's "My location"): the last fix when it's fresh (30 s), else a new one. */
export async function locateOnce(): Promise<Fix> {
  const s = current();
  if (s.fix && Date.now() - s.fix.at < 30_000) return s.fix;
  if (!source().available()) throw new Error("unavailable");
  try {
    onFix(await source().current({ timeoutMs: 10_000 }));
  } catch (e) {
    onError(e as RawGeoError);
    throw e;
  }
  return current().fix!;
}
