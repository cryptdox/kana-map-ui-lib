# kana-map

Maps for Cryptdox apps that use **kana**, Cryptdox's map service for Bangladesh. The package has two entry points:

| Entry | What it is | Runs on |
|---|---|---|
| `kana-map` | A typed **kana API client** (search, reverse, feature shapes, routes with steps, matrix, optimise, places, zones, tiles) plus geometry and formatting helpers. It uses only `fetch`, has no dependencies, and doesn't touch the DOM. | Node.js 18+ backends and browsers |
| `kana-map/react` | **Map UI** on React and Leaflet. `<KanaMap>` shows kana's tiles (OpenStreetMap's if they fail), keeps the view inside Bangladesh, and supports rotation, a compass (N/E/S/W, or উ/পূ/দ/প in Bangla), the viewer's location (blue dot, accuracy circle, heading cone, locate/follow button) and a scale bar. It also has markers, numbered stops, route lines with alternatives, area outlines, an address `<SearchBox>`, directions and hooks. | Browsers, PWAs, Capacitor apps |

```
kana-map            → dist/index.js  (ESM)  · dist/index.cjs  (CJS)  · .d.ts / .d.cts
kana-map/react      → dist/react.js  (ESM)  · dist/react.cjs  (CJS)  · .d.ts / .d.cts
kana-map/style.css  → dist/style.css
```

## Install

```sh
pnpm add kana-map                                   # a backend needs nothing else
pnpm add kana-map leaflet leaflet-rotate@0.2.8      # + react react-dom for the UI
```

Peer dependencies (all optional: a backend installs none of them):

| Peer | Range | Needed by |
|---|---|---|
| `react`, `react-dom` | `>=18` | `kana-map/react` |
| `leaflet` | `^1.9.4` | `kana-map/react` |
| `leaflet-rotate` | `0.2.8` (pinned: it is a plain script that patches `L`) | map rotation. Without it the map still works but can't turn. |

> leaflet-rotate is GPL-3.0. kana-map doesn't bundle it: your app installs it as a peer.

## Quick start: a backend (Node.js / Express)

Keep the organization's API key on the server. Never send it to a browser.

```ts
import express from "express";
import { createKanaClient, isKanaError } from "kana-map";

const kana = createKanaClient({ baseUrl: process.env.KANA_URL!, apiKey: process.env.KANA_API_KEY!, timeoutMs: 20_000, retry: 1 });
const app = express();

// your own proxy for your web app: the key stays here
app.get("/api/geocode/search", async (req, res) => {
  try {
    const r = await kana.search(String(req.query.q ?? ""), { limit: 8, lang: req.query.lang === "bn" ? "bn" : "en" });
    res.json({ items: r.items });
  } catch (e) {
    if (isKanaError(e) && e.code === "rate_limited") return res.status(429).set("retry-after", String(e.retryAfter ?? 60)).end();
    res.status(502).json({ message: (e as Error).message });
  }
});

// which delivery zone is this point in?
const { items } = await kana.zones.contains(23.7461, 90.3742);
// the best order to visit stops
const plan = await kana.optimize({ start: hub, stops, mode: "motorbike" });
```

CommonJS works too: `const { createKanaClient } = require("kana-map")`.

## Quick start: a React app

```tsx
import "leaflet/dist/leaflet.css";
import "kana-map/style.css";
import { createKanaClient } from "kana-map";
import { KanaProvider, KanaMap, Marker, SearchBox, SelectionLayer, useHitSelection } from "kana-map/react";

// kana's public map: no key and no sign-in, limited per address per minute
const kana = createKanaClient({ baseUrl: "https://kana.example.com", public: true });

function Explore() {
  const { select, selection } = useHitSelection();
  return (
    <>
      <SearchBox onPick={select} />
      <KanaMap className="map" scale>
        <SelectionLayer selection={selection} />
      </KanaMap>
    </>
  );
}

export default function App() {
  return (
    <KanaProvider client={kana} lang="bn">
      <Explore />
    </KanaProvider>
  );
}
```

Give the map a height (`.map { height: 420px }`). `<KanaMap>` has no fixed size.

## Modes of calling kana

| Mode | Client options | Use it for |
|---|---|---|
| **Public** | `{ baseUrl, public: true }` | kana's `/api/public/*`: search, reverse, feature and route without a key. Limited per address per minute (429 with `Retry-After`). A kana sign-in (`getToken`) gets 3× the limit. |
| **API key** | `{ baseUrl, apiKey }` | Backends: the tenant API (geocode, route, matrix, optimize, places, zones). `x-api-key`. |
| **Member** | `{ baseUrl, getToken, org }` | A signed-in kana member acting for an organization (`Authorization: Bearer` + `x-org`). |
| **App proxy** | `{ baseUrl: "/api/v1", paths, adapt, fetch \| getToken }` | Your backend calls kana with its key; the browser calls your backend. Map each endpoint to your path (`null` switches one off), reshape the answers with `adapt`, and authenticate with `getToken` or your own `fetch`. |

Proxy example (Crypt Transport's console):

```ts
const kana = createKanaClient({
  baseUrl: "/api/v1",
  org: slug,
  fetch: authFetch,                       // adds the person's token, refreshes on 401
  paths: { search: "/geocode/search", reverse: "/geocode/reverse", feature: null, route: null },
  adapt: { search: (raw) => ({ ...empty, items: raw.items.map(toGeoHit) }) },
});
await kana.search("dhanmondi 27", { params: { pickupPoint: id } });  // extra query params for your proxy
```

## Capacitor (Android / iOS)

The blue dot uses the browser's geolocation. In a native Capacitor app it uses Capacitor's Geolocation plugin when `window.Capacitor.Plugins.Geolocation` is present. You can also pass the plugin yourself:

```tsx
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { capacitorGeolocation, KanaProvider } from "kana-map/react";

<KanaProvider geolocation={Capacitor.isNativePlatform() ? capacitorGeolocation(Geolocation) : undefined}>…</KanaProvider>
```

If your app tracks the position itself (a rider's location pings, a background service), call `feedFix({ lat, lng, accuracy, at })` and the dot moves with it. Browsers share the location only over HTTPS or on localhost.

## Bangla

Use `<KanaProvider lang="bn">` (or a component's `lang` prop). The built-in strings, the compass letters (উ/পূ/দ/প), digits, distances ("৯.৩ কিমি"), durations ("১৮ মিনিট") and kana's answers (names, step instructions, route summaries) all switch to Bangla. You can override any string with `strings={{ bn: { "Show my location": "…" } }}`. See [docs/STYLING.md](docs/STYLING.md#bangla).

## Documentation

- [docs/CLIENT.md](docs/CLIENT.md): the core client, every method, its options, return types and errors
- [docs/REACT.md](docs/REACT.md): every component and hook, with a props table and an example
- [docs/STYLING.md](docs/STYLING.md): CSS variables, dark mode, Bangla, no scrollbars
- [docs/RECIPES.md](docs/RECIPES.md): booking pin and address autocomplete, a run's route with ETAs, an area outline from a search result, directions, a backend zone lookup, a distance matrix
- [docs/PUBLISHING.md](docs/PUBLISHING.md): releasing to npm (`npm login` or `NPM_TOKEN` in CI), versioning
- [CHANGELOG.md](CHANGELOG.md)

## Developing

```sh
pnpm install
pnpm typecheck && pnpm test && pnpm build
pnpm dev                                    # tsup --watch: rebuilds dist on save
cd example && pnpm install --ignore-workspace && pnpm dev    # http://localhost:5174 (a local kana on :4040)
```

To use your local copy in an app before publishing, add `"kana-map": "link:../kana-map-ui-lib"` to the app's dependencies. In its Vite config, set `resolve.dedupe: ["react", "react-dom", "leaflet", "leaflet-rotate"]` and allow the folder in `server.fs.allow`. With `pnpm dev` running here, the app reloads when `dist` changes.

## Licence

ISC © abir-hosen
