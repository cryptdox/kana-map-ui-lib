# The kana client (`kana-map`)

```ts
import { createKanaClient, KanaError, isKanaError, isRateLimited } from "kana-map";
```

The client has no dependencies. It uses the standard `fetch` and runs in Node.js 18+ (ESM or CommonJS) and browsers. Every call returns kana's `data` with the envelope `{ success, status, message, data }` removed, and every failure is a `KanaError`.

## `createKanaClient(options)`

| Option | Type | Default | What |
|---|---|---|---|
| `baseUrl` | `string` | — | kana's address (`https://kana.example.com`), your app's proxy (`/api/v1`), or `""` for the same origin. A trailing slash is dropped. |
| `apiKey` | `string` | — | A project key (`kna_live_…`), sent as `x-api-key`. Use it **on a server only**. |
| `getToken` | `() => string \| null \| Promise<…>` | — | A bearer token, read on every request: a kana sign-in, or your app's token for its proxy. |
| `org` | `string` | — | The organization a signed-in member acts for (`x-org`). |
| `public` | `boolean` | `false` | Use kana's public map (`/api/public/*`) for `search`, `reverse`, `feature` and `route`. The other calls throw `unsupported`. |
| `lang` | `"en" \| "bn"` | — | The default language for names, step instructions and summaries. |
| `headers` | `Record<string,string> \| () => …` | — | Extra headers, either fixed or computed per request. |
| `fetch` | `(url, init) => Promise<Response>` | global `fetch` | Your own fetch: undici, node-fetch, a wrapper that adds auth and refreshes tokens, or a test stub. |
| `paths` | `Partial<Record<KanaEndpoint, string \| null>>` | kana's | Path templates per endpoint for a proxy (`{id}` is filled in). `null` switches an endpoint off. |
| `adapt` | `{ search?, reverse?, feature?, route? }` | — | Reshapes a proxy's answers into kana's shapes. |
| `tilesUrl` | `string` | `baseUrl + /tiles/{z}/{x}/{y}.png` | The raster tile template. |
| `timeoutMs` | `number` | `20000` | Milliseconds before a call fails with `timeout`. `0` means no timeout. |
| `retry` | `number \| RetryOptions` | `0` | Retries for failed **GET** calls (see [Retries](#retries)). |
| `credentials` | `RequestCredentials` | fetch's default | Browsers only: `"include"` sends cookies to another origin. |

`KanaEndpoint` is one of `search`, `reverse`, `feature`, `route`, `matrix`, `optimize`, `whoami`, `places`, `place`, `zones`, `zone`, `zonesContains` or `tiles`. The defaults are `TENANT_PATHS` and `PUBLIC_PATHS` (both exported).

Every method also takes `CallOptions`:

| Field | What |
|---|---|
| `signal` | An `AbortSignal` that cancels the call (the error's code is `aborted`) |
| `timeoutMs` | A timeout for this call only |
| `params` | Extra query parameters, e.g. ones your proxy understands (`{ pickupPoint: id }`) |

## Geocoding

### `search(q, opts?) → Promise<GeoSearch>`

Takes text and returns places, POIs, roads, buildings, areas and addresses, best first. Works in English and Bangla.

| Option | Type | What |
|---|---|---|
| `near` | `{ lat, lng } \| "lat,lng"` | Rank results near this point higher |
| `limit` | `number` | Maximum number of results. The public map caps it at 10. |
| `lang` | `"en" \| "bn"` | Language of the names |

`GeoSearch` is `{ query, normalized, context, searched, items: GeoHit[], tookMs }`. Each `GeoHit` is `{ id, name, nameEn, nameBn, kind, type, lat, lng, upazila, district, division, label, confidence, distanceM?, verified? }`. `kind` is one of place, poi, road, building, admin, address, area, landuse or leisure. `verified: false` marks a community edit that kana's staff haven't checked yet (its id starts with `C`).

```ts
const { items } = await kana.search("ধানমন্ডি ২৭", { lang: "bn", near: { lat: 23.75, lng: 90.37 }, limit: 5 });
```

### `reverse(lat, lng, opts?) → Promise<Reverse>`

Takes a point and returns `{ road, place, poi, upazila, district, division, addressLine, tookMs }`. `road`, `place` and `poi` each carry a name in both languages (`name`, `nameEn`, `nameBn`) and their `distanceM`. Options: `lang` and `radius` (metres; at most 1000 on the public map). Coordinates are rounded to 6 decimals.

### `feature(id, opts?) → Promise<FeatureShape | null>`

Returns a search result's shape: an area's boundary, a road's line or a point, with `bbox: [minLng, minLat, maxLng, maxLat]`. It returns **`null`** when kana has no shape (404). The answer may arrive as `{ geometry, bbox }`, as a GeoJSON Feature or as `{ feature }`. All three are normalized (see `shapeOf`).

## Routing

### `route(query, opts?) → Promise<RouteResult>` (alias: `directions`)

| Query field | Type | What |
|---|---|---|
| `from`, `to` | `LatLng` | The two ends |
| `via` | `LatLng[]` | Stops on the way, in order: up to 10, or 5 on the public map. Not allowed together with `alternatives`. |
| `mode` | `"motorbike" \| "car" \| "bicycle" \| "walk"` | Travel mode. kana defaults to motorbike. |
| `alternatives` | `0–2` | How many other routes to return |
| `steps` | `boolean` | Turn-by-turn steps. kana defaults to `true`. |
| `lang` | `"en" \| "bn"` | Language of the step instructions, road names and summary |

The result is `RouteResult`: `{ distanceM, durationS, geometry (GeoJSON LineString), summary, steps[], alternatives[], from, to (snapped), via?, legs?, mode, level, tookMs }`. Each `RouteStep` is `{ type, modifier, instruction, road, ref, distanceM, durationS, location, bearingBefore, bearingAfter, exit? }`. Use `lineOf(route.geometry)` to get `[lat, lng]` pairs for Leaflet.

kana's errors: 400 means a bad mode, more than 2 alternatives or more than 10 via points. 404 means there is no route. 422 means there is no road within 3 km.

### `matrix(points, { mode }?) → Promise<MatrixResult>`

Takes up to 50 points and returns `distances[from][to]` in metres and `durations[from][to]` in seconds. A `null` entry means there is no route. Tenant API only.

### `optimize({ start, stops, end?, mode? }) → Promise<OptimizeResult>`

Finds the best order to visit up to 50 `stops`. Returns `{ order (indexes into stops), legs[{ index, to, distanceM, durationS, cumulativeDistanceM, cumulativeDurationS }], distanceM, durationS, given (the cost of the order you gave), unreachable, points, geometry }`. Tenant API only.

## Places (tenant API, `places:*` scopes)

| Method | What |
|---|---|
| `places.list(q?)` | `Paged<Place>`. `q` can be `{ type, search, externalRef, lat, lng, radius, offset, limit (≤100) }`. With `lat`/`lng`, results come nearest first, each with `distanceM`. |
| `places.all(q?)` | Every match, fetched 100 at a time |
| `places.near(lat, lng, q?)` | Places within `radius` metres (default 2000), nearest first |
| `places.get(id)` | One place |
| `places.byExternalRef(ref)` | The place with your id, or `null` |
| `places.create(input)` | A new place. `type` defaults to OTHER, `country` to BD. A duplicate externalRef answers 409. |
| `places.update(id, patch)` | Changes only the fields given |
| `places.remove(id)` | Deletes the place |
| `places.upsert(input & { externalRef }, knownId?)` | Updates `knownId` first; if that returns 404, finds the place by externalRef; otherwise creates it. Returns the place. |

`Place` fields: `{ id, orgId, name, type (HUB | BRANCH | PICKUP | ADDRESS | OTHER), addressLine1, addressLine2, area, city, district, postalCode, country, latitude, longitude, externalRef, tags, createdAt, updatedAt }`. kana returns `latitude` and `longitude` as decimals, so they may arrive as strings. Wrap them in `Number()`.

## Zones (tenant API, `zones:*` scopes)

| Method | What |
|---|---|
| `zones.list(q?)` | `Paged<Zone>`. `q` can be `{ search (name or externalRef), isActive, geometry (false leaves the shapes out), offset, limit }`. |
| `zones.all(q?)` | Every match, fetched 100 at a time |
| `zones.get(id)` | One zone, with its geometry |
| `zones.byExternalRef(ref)` | The zone with your id, or `null` |
| `zones.contains(lat, lng)` | `{ point, items }`: the **active** zones that contain the point |
| `zones.create(input)` | A new zone: `{ name, geometry (Polygon / MultiPolygon), externalRef?, isActive? }`. Names are unique per organization (409). |
| `zones.update(id, patch)` / `zones.setActive(id, bool)` / `zones.remove(id)` | Change, switch on or off, delete |
| `zones.upsert(input & { externalRef }, knownId?)` | Works like `places.upsert` |

## Other

| Member | What |
|---|---|
| `whoami()` | `{ orgId, orgSlug, role, scopes }`: whose key or sign-in this is |
| `tilesUrl({ version? })` | The `{z}/{x}/{y}` template. `version` adds `?v=` to bust caches. |
| `request(path, { method, query, body, headers, signal, timeoutMs })` | Any other call. It uses the same auth, envelope handling, errors and retries. |
| `who` | A cache key for this caller (`public:…`, `key:kna_live_…`, `org:acme@…`) |
| `options` | `{ baseUrl, public, lang, org, hasKey }`. The key itself is never repeated. |

## Errors

Every failure is a `KanaError` (`instanceof Error`):

| Field | What |
|---|---|
| `status` | The HTTP status, or 0 when there was no answer |
| `code` | `http`, `rate_limited` (429), `timeout`, `network`, `aborted` or `unsupported` (the endpoint isn't available with this client) |
| `message` | kana's message (`"No road within 3 km"`), else the status text |
| `retryAfter` | 429 only: the seconds from `Retry-After` |
| `body` | The parsed error body |
| `url` | The URL that was called |

```ts
try {
  await kana.route({ from, to });
} catch (e) {
  if (isRateLimited(e)) wait(e.retryAfter ?? 60);
  else if (isKanaError(e) && e.status === 422) say("No road near that point");
  else throw e;
}
```

`isKanaError` checks the error's shape, not only its class, so it also works across two copies of the package.

## Retries

`retry: 2` or `retry: { retries, on, backoffMs, maxWaitMs, nonIdempotent }`:

- `on` defaults to `["network", "timeout", "5xx", "429"]`.
- The wait starts at `backoffMs` (default 300 ms) and doubles each time. After a 429, the client waits `Retry-After` seconds instead, but gives up if that is longer than `maxWaitMs` (default 10 s).
- Only GET calls are retried, unless `nonIdempotent: true`. An abort is never retried.

## Helpers (no map library)

| Export | What |
|---|---|
| `lineOf(lineString)` | `[lat, lng][]` for Leaflet |
| `bboxOf(geometry)` | `[minLng, minLat, maxLng, maxLat]` or `null` |
| `polygonsOf(zoneGeometry)` | A Polygon or MultiPolygon as a list of polygons |
| `distanceM(a, b)` | Great-circle distance in metres |
| `inBangladesh(lat, lng)` | Whether the point is inside the box kana routes in |
| `parseLatLng("23.75, 90.37")` | `{ lat, lng }` or `null` |
| `formatDistance(m, lang)` / `formatDuration(s, lang)` / `formatNumber(n, lang)` | "9.3 km" / "৯.৩ কিমি", "1 h 25 min" / "১ ঘণ্টা ২৫ মিনিট", Bangla digits |
| `DHAKA`, `BANGLADESH_BOX`, `MAP_LIMITS` | The starting point and the country's limits |
| `queryString(obj)` | `"?a=1&near=23.7,90.4"`. Empty values are left out. |
| `OSM_TILES_URL` | OpenStreetMap's tile template |

All the response types are exported: `GeoHit`, `GeoSearch`, `Reverse`, `FeatureShape`, `RouteQuery`, `RouteResult`, `RouteOption`, `RouteStep`, `MatrixResult`, `OptimizeQuery`, `OptimizeResult`, `Place`, `PlaceInput`, `PlaceQuery`, `Zone`, `ZoneInput`, `ZoneQuery`, `ZonesAt`, `WhoAmI`, `Paged`, `LatLng`, `Position`, `AnyGeometry`, `ZoneGeometry`, `LineString`, `TravelMode`, `Lang` and more.
