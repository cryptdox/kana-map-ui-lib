import { KanaError, type KanaErrorCode } from "./errors";
import { bboxOf } from "./geo";
import type {
  AnyGeometry,
  FeatureShape,
  GeoSearch,
  Lang,
  LatLng,
  MatrixResult,
  OptimizeQuery,
  OptimizeResult,
  Paged,
  Place,
  PlaceInput,
  PlaceQuery,
  Reverse,
  RouteQuery,
  RouteResult,
  TravelMode,
  WhoAmI,
  Zone,
  ZoneInput,
  ZoneQuery,
  ZonesAt,
} from "./types";

/** OpenStreetMap's own raster tiles: the maps' fallback when kana's tiles don't load. */
export const OSM_TILES_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

/**
 * The endpoints the client calls. Each has a path template (`{id}` is filled in); an app's proxy can map them to its
 * own paths (`paths`), or switch one off (`null` → the call throws KanaError `unsupported`).
 */
export type KanaEndpoint = "search" | "reverse" | "feature" | "route" | "matrix" | "optimize" | "whoami" | "places" | "place" | "zones" | "zone" | "zonesContains" | "tiles";

/** kana's own paths for an organization (API key, or a member with `org`). */
export const TENANT_PATHS: Record<KanaEndpoint, string> = {
  search: "/api/geocode/search",
  reverse: "/api/geocode/reverse",
  feature: "/api/geocode/feature/{id}",
  route: "/api/route",
  matrix: "/api/route/matrix",
  optimize: "/api/route/optimize",
  whoami: "/api/whoami",
  places: "/api/places",
  place: "/api/places/{id}",
  zones: "/api/zones",
  zone: "/api/zones/{id}",
  zonesContains: "/api/zones/contains",
  tiles: "/tiles/{z}/{x}/{y}.png",
};

/** kana's public map (`/api/public/*`: no key, no sign-in, limited per address a minute). */
export const PUBLIC_PATHS: Record<KanaEndpoint, string | null> = {
  search: "/api/public/search",
  reverse: "/api/public/reverse",
  feature: "/api/public/feature/{id}",
  route: "/api/public/route",
  matrix: null,
  optimize: null,
  whoami: null,
  places: null,
  place: null,
  zones: null,
  zone: null,
  zonesContains: null,
  tiles: "/tiles/{z}/{x}/{y}.png",
};

/** A fetch-compatible function (the global `fetch`, undici's, node-fetch's, or an app's wrapper). */
export type Fetcher = (input: string, init: RequestInit) => Promise<Response>;

/** Retrying failed calls. */
export interface RetryOptions {
  /** extra attempts (default 0: no retry) */
  retries?: number;
  /** what to retry (default: network, timeout, 5xx and 429) */
  on?: ("network" | "timeout" | "5xx" | "429")[];
  /** the first wait in ms, doubled each time (default 300) */
  backoffMs?: number;
  /** a 429 whose Retry-After is longer than this isn't waited for (default 10 000 ms) */
  maxWaitMs?: number;
  /** retry POST / PUT / DELETE too (default false: only GET) */
  nonIdempotent?: boolean;
}

/**
 * Turning a proxy's answer into kana's shape, per endpoint — for an app whose backend reshapes kana's answers (it
 * gets the unwrapped `data`).
 */
export interface KanaAdapters {
  search?: (raw: unknown) => GeoSearch;
  reverse?: (raw: unknown, at: LatLng) => Reverse;
  feature?: (raw: unknown, id: string) => FeatureShape | null;
  route?: (raw: unknown) => RouteResult;
}

/** How to reach kana and who calls. */
export interface KanaClientOptions {
  /**
   * kana's address ("http://localhost:4040", "https://kana.cryptdox.com"), an app's own proxy ("/api/v1/maps"), or
   * "" for this origin (a dev proxy). No trailing slash needed.
   */
  baseUrl: string;
  /** a project key (`kna_live_…`), sent as `x-api-key` — on a server only, never in a browser */
  apiKey?: string;
  /** a bearer token (kana's IAM sign-in, or an app's own token for its proxy); called for every request */
  getToken?: () => string | null | undefined | Promise<string | null | undefined>;
  /** the organization a signed-in member acts for (`x-org`) */
  org?: string;
  /** kana's public map: search, reverse, feature and route through `/api/public/*` (no key, no sign-in) */
  public?: boolean;
  /** the default language of names, step instructions and summaries */
  lang?: Lang;
  /** extra headers on every request (static, or a function called per request) */
  headers?: Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>);
  /** the fetch to use (default: the global fetch — Node.js 18+ and browsers) */
  fetch?: Fetcher;
  /** paths per endpoint for an app's proxy; `null` switches an endpoint off */
  paths?: Partial<Record<KanaEndpoint, string | null>>;
  /** reshape a proxy's answers into kana's */
  adapt?: KanaAdapters;
  /** the tile URL template (default: `baseUrl` + the tiles path) */
  tilesUrl?: string;
  /** ms before a call is given up (default 20 000); 0 for none */
  timeoutMs?: number;
  /** retry failed calls: a number of retries, or options (default: none) */
  retry?: number | RetryOptions;
  /** credentials mode for browsers (default: the fetch default, "same-origin") */
  credentials?: RequestCredentials;
}

/** Per-call options. */
export interface CallOptions {
  /** cancel the call */
  signal?: AbortSignal;
  /** this call's timeout (ms), instead of the client's */
  timeoutMs?: number;
  /** extra query parameters (an app's proxy may take its own: `{ pickupPoint: "…" }`) */
  params?: Record<string, QueryValue>;
}

/** A raw request (`client.request`). */
export interface RequestOptions extends CallOptions {
  method?: string;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** A query parameter's value ({ lat, lng } is written "lat,lng"). */
export type QueryValue = string | number | boolean | null | undefined | LatLng;

/** "?a=1&b=x", leaving out empty values; a { lat, lng } becomes "lat,lng". */
export function queryString(params: Record<string, QueryValue> = {}) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    s.set(k, typeof v === "object" ? `${v.lat},${v.lng}` : String(v));
  }
  const out = s.toString();
  return out ? `?${out}` : "";
}

const point = (p: LatLng) => `${p.lat},${p.lng}`;
const trim = (u: string) => u.replace(/\/+$/, "");
const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((ok, no) => {
    const id = setTimeout(ok, ms);
    signal?.addEventListener("abort", () => (clearTimeout(id), no(new KanaError("Aborted", { code: "aborted" }))), { once: true });
  });

/** The answer as a shape, whether it came as { geometry, bbox }, a GeoJSON Feature, or { feature, bbox }. */
export function shapeOf(id: string, d: unknown): FeatureShape | null {
  const x = (d ?? {}) as { geometry?: AnyGeometry; bbox?: number[]; feature?: { geometry?: AnyGeometry; bbox?: number[] } } & Omit<FeatureShape, "id" | "geometry" | "bbox">;
  const geometry = x.geometry ?? x.feature?.geometry;
  if (!geometry?.type) return null;
  const box = x.bbox ?? x.feature?.bbox;
  return { id, geometry, bbox: Array.isArray(box) && box.length === 4 ? (box as FeatureShape["bbox"]) : bboxOf(geometry), name: x.name, nameEn: x.nameEn, nameBn: x.nameBn, kind: x.kind, type: x.type, verified: x.verified };
}

/** The kana client: see `createKanaClient`. */
export type KanaClient = ReturnType<typeof createKanaClient>;

/**
 * A typed client for kana's API — standard `fetch`, no dependencies, Node.js 18+ and browsers.
 *
 * ```ts
 * // a backend, with the organization's key
 * const kana = createKanaClient({ baseUrl: "https://kana.example.com", apiKey: process.env.KANA_API_KEY });
 * // a browser, kana's public map
 * const kana = createKanaClient({ baseUrl: "http://localhost:4040", public: true });
 * // a browser, through the app's own backend (the key stays there)
 * const kana = createKanaClient({ baseUrl: "/api/v1", paths: { search: "/geocode/search" }, getToken });
 * ```
 */
export function createKanaClient(options: KanaClientOptions) {
  const o = options;
  const base = trim(o.baseUrl ?? "");
  const paths: Record<KanaEndpoint, string | null> = { ...(o.public ? PUBLIC_PATHS : TENANT_PATHS), ...o.paths };
  const doFetch: Fetcher = o.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const retry: Required<RetryOptions> = {
    retries: 0,
    on: ["network", "timeout", "5xx", "429"],
    backoffMs: 300,
    maxWaitMs: 10_000,
    nonIdempotent: false,
    ...(typeof o.retry === "number" ? { retries: o.retry } : o.retry),
  };
  const lang = (l?: Lang) => l ?? o.lang;

  function pathOf(endpoint: KanaEndpoint, id?: string) {
    const p = paths[endpoint];
    if (p === null || p === undefined) throw new KanaError(`kana's ${endpoint} isn't available with this client${o.public ? " (the public map has search, reverse, feature and route only)" : ""}`, { code: "unsupported" });
    return id === undefined ? p : p.replace("{id}", encodeURIComponent(id));
  }

  async function headersFor(extra?: Record<string, string>, hasBody?: boolean) {
    const h: Record<string, string> = { accept: "application/json" };
    if (hasBody) h["content-type"] = "application/json";
    if (o.apiKey) h["x-api-key"] = o.apiKey;
    if (o.org) h["x-org"] = o.org;
    const token = o.getToken ? await o.getToken() : null;
    if (token) h.authorization = `Bearer ${token}`;
    Object.assign(h, typeof o.headers === "function" ? await o.headers() : o.headers, extra);
    return h;
  }

  /** One attempt. */
  async function attempt<T>(url: string, method: string, body: unknown, call: RequestOptions): Promise<T> {
    const timeoutMs = call.timeoutMs ?? o.timeoutMs ?? 20_000;
    const ctl = new AbortController();
    let timedOut = false;
    const timer = timeoutMs > 0 ? setTimeout(() => ((timedOut = true), ctl.abort()), timeoutMs) : undefined;
    const onAbort = () => ctl.abort();
    const headers = await headersFor(call.headers, body !== undefined);
    if (call.signal?.aborted) {
      clearTimeout(timer);
      throw new KanaError("Aborted", { code: "aborted", url });
    }
    call.signal?.addEventListener("abort", onAbort, { once: true });
    let r: Response;
    try {
      r = await doFetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: ctl.signal,
        ...(o.credentials && { credentials: o.credentials }),
      });
    } catch (err) {
      const code: KanaErrorCode = call.signal?.aborted ? "aborted" : timedOut ? "timeout" : "network";
      throw new KanaError(code === "timeout" ? `kana didn't answer within ${timeoutMs} ms` : code === "aborted" ? "Aborted" : `Can't reach kana: ${(err as Error)?.message ?? err}`, { code, url, cause: err });
    } finally {
      clearTimeout(timer);
      call.signal?.removeEventListener("abort", onAbort);
    }
    const text = await r.text().catch(() => "");
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!r.ok) {
      const msg = (data && typeof data === "object" && typeof (data as { message?: unknown }).message === "string" ? (data as { message: string }).message : r.statusText) || `HTTP ${r.status}`;
      const wait = Number(r.headers.get("retry-after"));
      throw new KanaError(msg, { status: r.status, code: r.status === 429 ? "rate_limited" : "http", retryAfter: r.status === 429 && wait > 0 ? wait : undefined, body: data ?? undefined, url });
    }
    // kana's envelope { success, status, message, data } → data (a real `data: null` stays null)
    return (data && typeof data === "object" && "success" in data && "data" in data ? (data as { data: unknown }).data : data) as T;
  }

  /**
   * Any call to kana (or the app's proxy): `path` is appended to `baseUrl`; the auth headers go along; the envelope is
   * unwrapped; errors are KanaErrors; retries as configured.
   */
  async function request<T = unknown>(path: string, call: RequestOptions = {}): Promise<T> {
    const method = (call.method ?? "GET").toUpperCase();
    const url = `${base}${path}${queryString(call.query)}`;
    const mayRetry = method === "GET" || retry.nonIdempotent;
    for (let n = 0; ; n++) {
      try {
        return await attempt<T>(url, method, call.body, call);
      } catch (err) {
        const e = err as KanaError;
        if (!mayRetry || n >= retry.retries || e.code === "aborted" || e.code === "unsupported") throw e;
        const kind = e.code === "rate_limited" ? "429" : e.code === "http" ? (e.status >= 500 ? "5xx" : null) : e.code;
        if (!kind || !retry.on.includes(kind as "429")) throw e;
        const wait = e.code === "rate_limited" && e.retryAfter ? e.retryAfter * 1000 : retry.backoffMs * 2 ** n;
        if (wait > retry.maxWaitMs) throw e;
        await sleep(wait, call.signal);
      }
    }
  }

  const get = async <T>(endpoint: KanaEndpoint, query?: Record<string, QueryValue>, call?: CallOptions, id?: string) => request<T>(pathOf(endpoint, id), { ...call, query: { ...query, ...call?.params } });
  const send = async <T>(method: string, endpoint: KanaEndpoint, body: unknown, call?: CallOptions, id?: string, query?: Record<string, QueryValue>) => request<T>(pathOf(endpoint, id), { ...call, method, body, query: { ...query, ...call?.params } });

  /* ───────── geocoding ───────── */

  /** Search options. */
  type SearchOptions = CallOptions & { near?: LatLng | string; limit?: number; lang?: Lang };

  /**
   * Text → places, POIs, roads, buildings, areas and addresses, best first (English or Bangla). `near` ranks results
   * around a point higher. The public map gives at most 10.
   */
  async function search(q: string, opts: SearchOptions = {}): Promise<GeoSearch> {
    const near = typeof opts.near === "string" ? opts.near : opts.near && point(opts.near);
    const limit = o.public && !o.paths?.search ? Math.min(opts.limit ?? 10, 10) : opts.limit;
    const raw = await get<unknown>("search", { q, near, limit, lang: lang(opts.lang) }, opts);
    if (o.adapt?.search) return o.adapt.search(raw);
    const r = (raw ?? {}) as Partial<GeoSearch>;
    return { query: r.query ?? q, normalized: r.normalized ?? q, context: r.context ?? [], searched: r.searched ?? q, tookMs: r.tookMs ?? 0, items: r.items ?? [] };
  }

  /** A point → its road, place, POI, upazila / district / division and a readable address line. */
  async function reverse(lat: number, lng: number, opts: CallOptions & { lang?: Lang; radius?: number } = {}): Promise<Reverse> {
    const raw = await get<unknown>("reverse", { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), radius: opts.radius, lang: lang(opts.lang) }, opts);
    return o.adapt?.reverse ? o.adapt.reverse(raw, { lat, lng }) : (raw as Reverse);
  }

  /** A search result's shape (an area's boundary, a road's line, a point) and its box; null when kana has none (404). */
  async function feature(id: string, opts: CallOptions & { lang?: Lang } = {}): Promise<FeatureShape | null> {
    try {
      const raw = await get<unknown>("feature", { lang: lang(opts.lang) }, opts, id);
      return o.adapt?.feature ? o.adapt.feature(raw, id) : shapeOf(id, raw);
    } catch (err) {
      if ((err as KanaError).status === 404) return null;
      throw err;
    }
  }

  /* ───────── routing ───────── */

  /**
   * A route from `from` to `to`: a travel mode, stops on the way (`via`), up to 2 alternatives, turn-by-turn steps in
   * a language. kana answers 404 (no route) or 422 (no road within 3 km) as KanaErrors.
   */
  async function route(q: RouteQuery, opts: CallOptions = {}): Promise<RouteResult> {
    const raw = await get<unknown>(
      "route",
      {
        from: point(q.from),
        to: point(q.to),
        mode: q.mode,
        via: q.via?.length ? q.via.map(point).join(";") : undefined,
        alternatives: q.alternatives,
        steps: q.steps,
        lang: lang(q.lang),
      },
      opts
    );
    return o.adapt?.route ? o.adapt.route(raw) : (raw as RouteResult);
  }

  /** Distances (m) and durations (s) between every pair of points (≤ 50). Tenant API only. */
  const matrix = (points: LatLng[], opts: CallOptions & { mode?: TravelMode } = {}) => send<MatrixResult>("POST", "matrix", { points, ...(opts.mode && { mode: opts.mode }) }, opts);

  /** The best order to visit `stops` from `start` (and to `end`), with each leg and the road line. Tenant API only. */
  const optimize = (q: OptimizeQuery, opts: CallOptions = {}) => send<OptimizeResult>("POST", "optimize", { start: q.start, stops: q.stops, ...(q.end && { end: q.end }), ...(q.mode && { mode: q.mode }) }, opts);

  /** Whose key / sign-in this is: kana's organization, the role and the key's scopes. */
  const whoami = (opts: CallOptions = {}) => get<WhoAmI>("whoami", undefined, opts);

  /* ───────── places ───────── */

  const places = {
    /** The organization's places: by type, text, externalRef — or nearest first around lat / lng within `radius` m. */
    list: (q: PlaceQuery = {}, opts?: CallOptions) => get<Paged<Place>>("places", { ...q }, opts),
    /** Every place matching `q`, page by page (100 at a time). */
    async all(q: Omit<PlaceQuery, "offset" | "limit"> = {}, opts?: CallOptions) {
      const out: Place[] = [];
      for (let offset = 0; ; offset += 100) {
        const r = await places.list({ ...q, offset, limit: 100 }, opts);
        out.push(...r.items);
        if (offset + 100 >= r.total || !r.items.length) return out;
      }
    },
    /** Places within `radius` metres (default 2000) of a point, nearest first, each with `distanceM`. */
    near: (lat: number, lng: number, q: Omit<PlaceQuery, "lat" | "lng"> = {}, opts?: CallOptions) => places.list({ ...q, lat, lng }, opts),
    /** One place. */
    get: (id: string, opts?: CallOptions) => get<Place>("place", undefined, opts, id),
    /** The place with this externalRef (your own id), or null. */
    byExternalRef: async (externalRef: string, opts?: CallOptions) => (await places.list({ externalRef, limit: 1 }, opts)).items[0] ?? null,
    /** A new place (`type` defaults to OTHER, `country` to BD). 409 when the externalRef is taken. */
    create: (p: PlaceInput, opts?: CallOptions) => send<Place>("POST", "places", p, opts),
    /** Changes a place (only the fields given). */
    update: (id: string, p: Partial<PlaceInput>, opts?: CallOptions) => send<Place>("PUT", "place", p, opts, id),
    /** Deletes a place. */
    remove: (id: string, opts?: CallOptions) => send<unknown>("DELETE", "place", undefined, opts, id),
    /**
     * Creates or updates by your own id (`externalRef`, required): the known kana id first (a 404 there falls through),
     * then the place with that externalRef, else a new one. Returns the place.
     */
    async upsert(p: PlaceInput & { externalRef: string }, knownId?: string | null, opts?: CallOptions) {
      if (knownId) {
        try {
          return await places.update(knownId, p, opts);
        } catch (err) {
          if ((err as KanaError).status !== 404) throw err;
        }
      }
      const found = await places.byExternalRef(p.externalRef, opts);
      if (found) return places.update(found.id, p, opts);
      return places.create({ country: "BD", ...p }, opts);
    },
  };

  /* ───────── zones ───────── */

  const zones = {
    /** The organization's zones (`geometry: false` leaves the shapes out). */
    list: (q: ZoneQuery = {}, opts?: CallOptions) => get<Paged<Zone>>("zones", { ...q }, opts),
    /** Every zone matching `q`, page by page (100 at a time). */
    async all(q: Omit<ZoneQuery, "offset" | "limit"> = {}, opts?: CallOptions) {
      const out: Zone[] = [];
      for (let offset = 0; ; offset += 100) {
        const r = await zones.list({ ...q, offset, limit: 100 }, opts);
        out.push(...r.items);
        if (offset + 100 >= r.total || !r.items.length) return out;
      }
    },
    /** One zone, with its geometry. */
    get: (id: string, opts?: CallOptions) => get<Zone>("zone", undefined, opts, id),
    /** The zone with this externalRef, or null. */
    byExternalRef: async (externalRef: string, opts?: CallOptions) => (await zones.list({ search: externalRef, geometry: false, limit: 100 }, opts)).items.find((z) => z.externalRef === externalRef) ?? null,
    /** The active zones containing a point. */
    contains: (lat: number, lng: number, opts?: CallOptions) => get<ZonesAt>("zonesContains", { lat, lng }, opts),
    /** A new zone (names are unique per organization: 409). */
    create: (z: ZoneInput, opts?: CallOptions) => send<Zone>("POST", "zones", z, opts),
    /** Changes a zone (only the fields given). */
    update: (id: string, z: Partial<ZoneInput>, opts?: CallOptions) => send<Zone>("PUT", "zone", z, opts, id),
    /** Switches a zone on or off (an inactive zone doesn't match `contains`). */
    setActive: (id: string, isActive: boolean, opts?: CallOptions) => send<Zone>("PUT", "zone", { isActive }, opts, id),
    /** Deletes a zone. */
    remove: (id: string, opts?: CallOptions) => send<unknown>("DELETE", "zone", undefined, opts, id),
    /** Creates or updates by `externalRef`: the known kana id first (404 falls through), then by externalRef, else new. */
    async upsert(z: ZoneInput & { externalRef: string }, knownId?: string | null, opts?: CallOptions) {
      if (knownId) {
        try {
          return await zones.update(knownId, z, opts);
        } catch (err) {
          if ((err as KanaError).status !== 404) throw err;
        }
      }
      const found = await zones.byExternalRef(z.externalRef, opts);
      if (found) return zones.update(found.id, z, opts);
      return zones.create(z, opts);
    },
  };

  /** The raster tile URL template for Leaflet / MapLibre (`{z}/{x}/{y}`); `version` adds a cache-buster. */
  function tilesUrl(opts: { version?: string | number } = {}) {
    const t = o.tilesUrl ?? `${base}${paths.tiles ?? TENANT_PATHS.tiles}`;
    return opts.version ? `${t}${t.includes("?") ? "&" : "?"}v=${opts.version}` : t;
  }

  return {
    /** the options this client was made with (the key isn't repeated) */
    options: { baseUrl: base, public: !!o.public, lang: o.lang, org: o.org, hasKey: !!o.apiKey } as const,
    /** a cache key for this caller ("public", "key:kna_live_ab…", "org:acme", or the base URL) */
    who: o.public ? `public:${base}` : o.apiKey ? `key:${o.apiKey.slice(0, 16)}` : o.org ? `org:${o.org}@${base}` : base || "same-origin",
    search,
    reverse,
    feature,
    route,
    /** an alias of `route` (directions with steps) */
    directions: route,
    matrix,
    optimize,
    whoami,
    places,
    zones,
    tilesUrl,
    request,
  };
}
