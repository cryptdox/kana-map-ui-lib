import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { formatDistance, formatDuration, formatNumber, inBangladesh, isKanaError, TRAVEL_MODES, type GeoHit, type KanaClient, type Lang, type LatLng, type RouteOption, type RouteResult, type RouteStep, type TravelMode } from "kana-map";
import { useKana } from "./context";
import { locateOnce } from "./location";
import { useAsync } from "./selection";
import { errorText, SearchBox } from "./SearchBox";
import { FitBounds, FlyTo } from "./KanaMap";
import { Marker, RouteLine } from "./layers";
import { useMap } from "./map-context";
import { ArrowIcon, BicycleIcon, CarIcon, CrosshairIcon, FlagIcon, LoaderIcon, LocateIcon, MotorbikeIcon, PlusIcon, RoundaboutIcon, SwapIcon, UturnIcon, WalkIcon, XIcon } from "./icons";

/** At most this many stops between the ends. */
export const MAX_STOPS = 10;

/** One box of the directions form. */
export interface DirectionsPoint {
  id: number;
  at: LatLng | null;
  /** what the box shows: a search hit's name, "My location", an address from the map */
  text: string;
}

/** Where directions start. */
export interface DirectionsStart {
  from?: LatLng | null;
  fromText?: string;
  to?: LatLng | null;
  toText?: string;
  mode?: TravelMode;
}

let nextId = 1;
const blank = (): DirectionsPoint => ({ id: nextId++, at: null, text: "" });
const short = (p: LatLng) => `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;
const pointsOf = (s?: DirectionsStart): DirectionsPoint[] => [
  { ...blank(), at: s?.from ?? null, text: s?.from ? s.fromText ?? short(s.from) : "" },
  { ...blank(), at: s?.to ?? null, text: s?.to ? s.toText ?? short(s.to) : "" },
];

/** Options of `useDirections`. */
export interface UseDirectionsOptions {
  /** a client other than the provider's */
  client?: KanaClient | null;
  lang?: Lang;
  initial?: DirectionsStart;
  /** alternatives to ask for when there are no stops (0–2, default 2) */
  alternatives?: number;
}

/**
 * Directions without any UI: the From / To / stops, the mode, kana's routes (the best and up to 2 alternatives), the
 * chosen one, the step in focus — and what a map click does. Pair it with `<DirectionsPanel>` and
 * `<DirectionsLayers>`, or build your own form.
 */
export function useDirections({ client: given, lang: langProp, initial, alternatives = 2 }: UseDirectionsOptions = {}) {
  const kana = useKana();
  const client = given ?? kana.client;
  const lang = langProp ?? kana.lang;
  const [points, setPoints] = useState<DirectionsPoint[]>(() => pointsOf(initial));
  const [mode, setMode] = useState<TravelMode>(initial?.mode ?? "motorbike");
  const [picking, setPicking] = useState<number | null>(null);
  const [chosen, setChosen] = useState(0);
  const [focus, setFocus] = useState<{ at: [number, number]; step: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  const ready = !!points[0].at && !!points[points.length - 1].at;
  const via = points.slice(1, -1).flatMap((p) => (p.at ? [p.at] : []));
  const outside = points.some((p) => p.at && !inBangladesh(p.at.lat, p.at.lng));
  const key = `${points.map((p) => p.at && short(p.at)).join("|")}|${mode}|${lang}`;
  const q = useAsync<RouteResult>(
    ready && !outside && client ? (signal) => client.route({ from: points[0].at!, to: points[points.length - 1].at!, via, mode, lang, alternatives: via.length ? 0 : alternatives }, { signal }) : null,
    [key, !!client]
  );
  const route = ready ? q.data : undefined;
  const options: RouteOption[] = useMemo(() => (route ? [route, ...(route.alternatives ?? [])] : []), [route]);
  useEffect(() => (setChosen(0), setFocus(null)), [route]);

  const set = (i: number, at: LatLng | null, text: string) => setPoints((ps) => ps.map((p, k) => (k === i ? { ...p, at, text } : p)));
  /** a point from the map: its coordinates at once, then a readable address */
  const fromMap = (i: number, at: LatLng) => {
    set(i, at, short(at));
    client
      ?.reverse(at.lat, at.lng, { lang })
      .then((rv) => {
        const label = rv.addressLine ?? rv.road?.name ?? rv.place?.name;
        if (label) setPoints((ps) => ps.map((p, k) => (k === i && p.at === at ? { ...p, text: label } : p)));
      })
      .catch(() => undefined);
  };
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) return;
    first.current = false;
    points.forEach((p, i) => p.at && p.text === short(p.at) && fromMap(i, p.at));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    points,
    mode,
    setMode,
    /** the routes: [the best, …alternatives] */
    options,
    /** the whole answer (legs, tookMs) */
    route,
    chosen,
    choose: (k: number) => (setChosen(k), setFocus(null)),
    /** the chosen option */
    pick: options[chosen] ?? options[0],
    loading: q.loading,
    error: q.error,
    ready,
    outside,
    /** the box the next map click fills (null: the first empty one) */
    picking,
    setPicking,
    /** the map waits for a click (a box is being picked, or one is empty) */
    waitingForClick: picking !== null || points.some((p) => !p.at),
    focus,
    focusStep: (s: RouteStep, k: number) => setFocus({ at: [s.location.lat, s.location.lng], step: k }),
    locating,
    locError,
    /** fill a box from a search hit */
    setFromHit: (i: number, h: GeoHit) => set(i, { lat: h.lat, lng: h.lng }, h.name),
    /** fill a box with a point (its address is looked up) */
    setPoint: fromMap,
    /** a map click: fills the box being picked, else the first empty one */
    click: (lat: number, lng: number) => {
      const i = picking ?? points.findIndex((p) => !p.at);
      if (i < 0) return;
      fromMap(i, { lat, lng });
      setPicking(null);
    },
    /** fill a box with the viewer's location */
    myLocation: (i: number) => {
      setLocating(true);
      setLocError(null);
      locateOnce()
        .then((f) => set(i, { lat: f.lat, lng: f.lng }, kana.t("My location")))
        .catch(() => setLocError(kana.t("Couldn't get your location (permission, or no GPS).")))
        .finally(() => setLocating(false));
    },
    swap: () => setPoints((ps) => [...ps].reverse()),
    addStop: () => setPoints((ps) => (ps.length - 2 < MAX_STOPS ? [...ps.slice(0, -1), blank(), ps[ps.length - 1]] : ps)),
    removeStop: (i: number) => setPoints((ps) => ps.filter((_, k) => k !== i)),
    /** start again from other ends */
    reset: (s?: DirectionsStart) => {
      const ps = pointsOf(s);
      setPoints(ps);
      if (s?.mode) setMode(s.mode);
      setPicking(null);
      setFocus(null);
      ps.forEach((p, i) => p.at && p.text === short(p.at) && fromMap(i, p.at));
    },
    lang,
  };
}

/** What `useDirections` returns. */
export type Directions = ReturnType<typeof useDirections>;

const MODE_ICON: Record<TravelMode, ComponentType<{ className?: string }>> = { car: CarIcon, motorbike: MotorbikeIcon, bicycle: BicycleIcon, walk: WalkIcon };
const MODE_TEXT: Record<TravelMode, string> = { car: "Car", motorbike: "Motorbike", bicycle: "Bicycle", walk: "Walk" };

/** A step's icon: an arrow turned to the maneuver. */
function StepIcon({ s }: { s: RouteStep }) {
  if (s.type === "arrive" || s.type === "waypoint") return <FlagIcon className="km-step-icon km-danger" />;
  if (s.type === "roundabout") return <RoundaboutIcon className="km-step-icon" />;
  if (s.type === "uturn" || s.modifier === "uturn") return <UturnIcon className="km-step-icon" />;
  const m = s.modifier ?? "straight";
  const deg = m === "straight" ? 0 : m.startsWith("slight") ? (m.endsWith("left") ? -45 : 45) : m.startsWith("sharp") ? (m.endsWith("left") ? -135 : 135) : m.endsWith("left") ? -90 : 90;
  return <ArrowIcon className="km-step-icon" style={{ transform: `rotate(${s.type === "depart" ? 0 : deg}deg)` }} />;
}

/**
 * The directions form and results: From / To (search with suggestions, a point picked on the map, "My location"),
 * stops, the mode, the routes (time, distance, "via …"; a click picks one) and the chosen one's steps (a click focuses
 * the map on the maneuver).
 */
export function DirectionsPanel({ directions: d, className, showForm = true, showResults = true }: { directions: Directions; className?: string; showForm?: boolean; showResults?: boolean }) {
  const { t } = useKana();
  const lang = d.lang;
  const n = d.points.length;
  return (
    <div className={`km-directions ${className ?? ""}`}>
      {showForm && (
        <div className="km-dir-form">
          {d.points.map((p, i) => (
            <div key={p.id} className="km-dir-row">
              {i === 0 ? <span className="km-dir-dot km-dir-start" /> : i === n - 1 ? <span className="km-dir-dot km-dir-end" /> : <span className="km-dir-dot km-dir-stop">{formatNumber(i, lang)}</span>}
              <SearchBox
                lang={lang}
                value={p.text}
                near={d.points[0].at}
                className="km-grow"
                placeholder={i === 0 ? t("Choose a starting point") : i === n - 1 ? t("Choose a destination") : t("Add a stop")}
                onPick={(h) => d.setFromHit(i, h)}
              />
              <button type="button" onClick={() => d.setPicking(d.picking === i ? null : i)} className={`km-icon-btn${d.picking === i ? " km-active" : ""}`} title={t("Pick on the map")} aria-label={t("Pick on the map")} aria-pressed={d.picking === i}>
                <CrosshairIcon />
              </button>
              {i === 0 ? (
                <button type="button" onClick={() => d.myLocation(0)} className="km-icon-btn" title={t("My location")} aria-label={t("My location")}>
                  {d.locating ? <LoaderIcon className="km-spin" /> : <LocateIcon />}
                </button>
              ) : i < n - 1 ? (
                <button type="button" onClick={() => d.removeStop(i)} className="km-icon-btn" title={t("Remove this stop")} aria-label={t("Remove this stop")}>
                  <XIcon />
                </button>
              ) : (
                <button type="button" onClick={d.swap} className="km-icon-btn" title={t("Swap start and destination")} aria-label={t("Swap start and destination")}>
                  <SwapIcon />
                </button>
              )}
            </div>
          ))}
          <div className="km-dir-tools">
            <button type="button" onClick={d.addStop} disabled={n - 2 >= MAX_STOPS} className="km-link">
              <PlusIcon /> {t("Add a stop")}
            </button>
            {d.picking !== null && <span className="km-muted-text">· {t("Click the map to set this point")}</span>}
          </div>
          {d.locError && <p className="km-danger km-small">{d.locError}</p>}
          <div className="km-modes" role="radiogroup" aria-label={t("Travel mode")}>
            {TRAVEL_MODES.map((m) => {
              const Icon = MODE_ICON[m];
              return (
                <button key={m} type="button" role="radio" aria-checked={d.mode === m} onClick={() => d.setMode(m)} className={`km-mode${d.mode === m ? " km-active" : ""}`}>
                  <Icon />
                  {t(MODE_TEXT[m])}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {showResults && (
        <div className="km-dir-results">
          {d.outside && <p className="km-danger km-small">{t("Routing covers Bangladesh only — a point is outside it.")}</p>}
          {!d.ready && !d.outside && <p className="km-muted-text km-small">{t("Choose a start and a destination — search, pick on the map, or use your location.")}</p>}
          {d.ready && d.loading && (
            <p className="km-muted-text km-small km-row">
              <LoaderIcon className="km-spin km-brand" /> {t("Finding the route…")}
            </p>
          )}
          {d.ready && !!d.error && (
            <div role="alert" className="km-alert" data-error-status={isKanaError(d.error) ? d.error.status : undefined}>
              {errorText(d.error, t)}
            </div>
          )}
          {d.pick && (
            <>
              <ol className="km-routes" aria-label={t("Routes")}>
                {d.options.map((o, k) => {
                  const Icon = MODE_ICON[d.mode];
                  return (
                    <li key={k}>
                      <button type="button" onClick={() => d.choose(k)} aria-pressed={k === d.chosen} className={`km-route${k === d.chosen ? " km-active" : ""}`}>
                        <Icon className="km-route-icon" />
                        <span className="km-min0 km-grow">
                          <span className="km-route-name km-truncate">{o.summary}</span>
                          <span className="km-muted-text km-small">{k === 0 ? t("Fastest route") : t("Alternative")}</span>
                        </span>
                        <span className="km-route-num">
                          <b className={k === 0 ? "km-ok" : undefined}>{formatDuration(o.durationS, lang)}</b>
                          <span className="km-muted-text km-small">{formatDistance(o.distanceM, lang)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {d.route?.legs && <p className="km-muted-text km-small">{d.route.legs.map((l, k) => `${formatNumber(k + 1, lang)}: ${formatDistance(l.distanceM, lang)} · ${formatDuration(l.durationS, lang)}`).join("  ·  ")}</p>}
              <div className="km-dir-total">
                <b>{formatDuration(d.pick.durationS, lang)}</b>
                <span>{formatDistance(d.pick.distanceM, lang)}</span>
              </div>
              <ol className="km-steps" aria-label={t("Steps")}>
                {(d.pick.steps ?? []).map((s, k) => (
                  <li key={k}>
                    <button type="button" onClick={() => d.focusStep(s, k)} className={`km-step${d.focus?.step === k ? " km-active" : ""}`}>
                      <StepIcon s={s} />
                      <span className="km-min0 km-grow">
                        <span className="km-step-text">{s.instruction}</span>
                        {s.distanceM > 0 && (
                          <span className="km-muted-text km-small">
                            {formatDistance(s.distanceM, lang)}
                            {s.durationS >= 60 && <> · {formatDuration(s.durationS, lang)}</>}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * What the directions draw on a `<KanaMap>`: the ends and stops (draggable), the routes (the others lighter and
 * clickable), the focused step; map clicks fill the boxes. Also set `<KanaMap picking={d.waitingForClick}>`.
 */
export function DirectionsLayers({ directions: d, padBottom = 0, padTop = 0, padLeft = 0 }: { directions: Directions; padBottom?: number; padTop?: number; padLeft?: number }) {
  const map = useMap();
  const click = useRef(d.click);
  click.current = d.click;
  useEffect(() => {
    const on = (e: { latlng: { lat: number; lng: number } }) => click.current(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    map.on("click", on);
    return () => void map.off("click", on);
  }, [map]);
  const n = d.points.length;
  const fitKey = d.route ? `r${d.route.distanceM}:${d.route.durationS}:${d.options.length}` : d.points.map((p) => p.at && short(p.at)).join("|");
  return (
    <>
      {d.route && <RouteLine route={d.route} selected={d.chosen} onSelect={d.choose} titleOf={(o) => `${formatDuration(o.durationS, d.lang)} · ${o.summary ?? ""}`} />}
      {d.points.map((p, i) =>
        p.at ? <Marker key={p.id} position={p.at} kind={i === 0 ? "start" : i === n - 1 ? "end" : "stop"} label={i > 0 && i < n - 1 ? formatNumber(i, d.lang) : undefined} title={p.text} draggable onMove={(lat, lng) => d.setPoint(i, { lat, lng })} /> : null
      )}
      {d.focus && <Marker position={d.focus.at} kind="probe" />}
      <FitBounds points={d.points.flatMap((p) => (p.at ? [p.at] : []))} geometries={d.pick?.geometry ? [d.pick.geometry] : []} fitKey={fitKey} padBottom={padBottom} padTop={padTop} padLeft={padLeft} />
      <FlyTo to={d.focus?.at} />
    </>
  );
}

