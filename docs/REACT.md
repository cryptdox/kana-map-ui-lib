# React components and hooks (`kana-map/react`)

```tsx
import "leaflet/dist/leaflet.css";
import "kana-map/style.css";
import { KanaProvider, KanaMap, Marker /* … */ } from "kana-map/react";
```

Import both stylesheets once, Leaflet's first. Components that draw on the map (markers, lines, areas, `FitBounds`) must be **children of `<KanaMap>`**.

## `<KanaProvider>`

Gives every map, search box and directions panel inside it the client, the language and the strings.

| Prop | Type | Default | What |
|---|---|---|---|
| `client` | `KanaClient \| null` | `null` | Used by search, shapes and directions. A map that only draws doesn't need one. |
| `lang` | `"en" \| "bn"` | `"en"` | The language of the UI's words, digits and kana's answers |
| `strings` | `{ en?: {…}, bn?: {…} }` | — | Overrides for the built-in words. The keys are the English text. |
| `tilesUrl` | `string` | `client.tilesUrl()`, else `/tiles/{z}/{x}/{y}.png` | The tile template |
| `osmFallback` | `boolean` | `true` | Switch to OpenStreetMap's tiles when kana's fail (3 errors and no tile loaded) |
| `geolocation` | `GeolocationAdapter` | browser, or Capacitor when native | Where the viewer's positions come from |

`useKana()` returns `{ client, lang, t, tilesUrl, osmFallback }`. `useKanaClient(name)` returns the client and throws if there is none.

## `<KanaMap>`

A Leaflet map with kana's tiles, Bangladesh's limits (`maxBounds` [[20, 87.5], [27, 93]]; zooming out stops when the country fits the map, at zoom 6–8), rotation, the compass, the viewer's location and the locate button.

| Prop | Type | Default | What |
|---|---|---|---|
| `className`, `style` | | | The box. **Give it a height.** |
| `center` | `[lat, lng]` | Dhaka | Where the map starts |
| `zoom` | `number` | `12` | The starting zoom |
| `rotate` | `boolean` | `true` | Turning with two fingers, Shift + wheel, or by dragging the compass (needs leaflet-rotate) |
| `compass` | `boolean` | `true` | The compass. A tap faces north; dragging it or pressing ← / → turns the map. |
| `locate` | `boolean` | `true` | The blue dot, accuracy circle, heading cone and locate/follow button, with the polite "allow location?" card |
| `scale` | `boolean` | `false` | A metric scale bar, bottom left |
| `zoomControl` | corner \| `false` | `"topleft"` | Leaflet's + / − buttons |
| `scrollWheelZoom` | `boolean` | `false` | Zoom with the wheel. Off by default so the page scrolls. |
| `limits` | `boolean` | `true` | Keep the view inside Bangladesh |
| `tilesUrl`, `tilesVersion`, `osmFallback` | | the provider's | The tiles |
| `onPick` | `(lat, lng) => void` | — | A click on the map, rounded to 6 decimals |
| `picking` | `boolean` | — | Shows a crosshair cursor while the map waits for a click |
| `onContextMenu` | `(lat, lng, x, y) => void` | — | Right-click or long press |
| `onView` | `(bbox, zoom) => void` | — | Called after every move |
| `onMap` | `(map: L.Map) => void` | — | The Leaflet map, once it exists |
| `uiTop`, `uiBottom` | `number` | `0` | Pixels kept free above the controls and below the cards, e.g. for a floating search bar or a bottom sheet |
| `label` | `string` | `"Map"` | The accessible name |

The locate button cycles through: centre on me → follow me → (with a compass) turn the map with the phone. Dragging the map stops following. If the viewer is outside Bangladesh, the map says so and doesn't move.

```tsx
<KanaMap className="h-80 rounded-2xl" onPick={(lat, lng) => setPin({ lat, lng })} picking>
  {pin && <Marker position={pin} kind="home" draggable onMove={(lat, lng) => setPin({ lat, lng })} />}
  <FitBounds points={pin ? [pin] : []} />
</KanaMap>
```

### `<FitBounds>`

Keeps points, shapes and circles in view, refitting when they change (or when `fitKey` changes).

| Prop | Default | What |
|---|---|---|
| `points` | `[]` | `[lat, lng]` or `{ lat, lng }` |
| `geometries` | `[]` | GeoJSON geometries, Features or FeatureCollections |
| `circles` | `[]` | `{ lat, lng, radiusM }` |
| `fitKey` | derived from the inputs | Refit only when this changes |
| `padding` | `30` | Pixels around |
| `padTop`, `padBottom`, `padLeft` | `0` | Pixels covered by something, e.g. a bottom sheet or side panel |
| `maxZoom` | `16` | How close to zoom when fitting several things |
| `singleZoom` | `15` | The zoom for a single point (the map never zooms out to reach it) |

### `<FlyTo to zoom?>`

Moves the map to a point whenever the point changes.

### `<MapOverlay className? style?>`

Renders React content over the map, inside its box. Clicks and wheel events stay out of the map. The built-in classes `km-overlay-top` and `km-overlay-bottom` place it at the top or bottom.

### `useMap()`

Returns the Leaflet map of the enclosing `<KanaMap>`, for your own layers.

## Layers

### `<Marker>`

A teardrop pin.

| Prop | Type | What |
|---|---|---|
| `position` | `{ lat, lng } \| [lat, lng]` | Where the pin sits |
| `kind` | `PinKind` | A preset colour and glyph: `hub`, `sorting`, `branch`, `pickup`, `home`, `merchant`, `pin` (default), `area`, `start`, `end`, `stop`, `result`, `probe` or `other`. See `PIN_KINDS`. |
| `color`, `glyph` | `string` | Override the kind's colour or glyph |
| `label` | `string \| number` | Bold white text instead of the glyph ("A", "3") |
| `size` | `number` | Pixels (default 30) |
| `muted` | `boolean` | Faded and drawn under the others |
| `title`, `subtitle` | `string` | The popup text. The popup shows when there's no `onClick` and the pin isn't draggable. |
| `popup` | `boolean` | Forces the popup on or off |
| `draggable`, `onMove(lat, lng)` | | Lets the viewer drag the pin |
| `onClick` | `() => void` | A click. It doesn't reach the map's `onPick`. |
| `zIndexOffset`, `className` | | |

`pinHtml({ color, glyph, label, size, muted })` returns the pin's HTML for your own `L.divIcon`.

### `<NumberedMarker n={3} …>`

A stop's pin with its number. It takes the same props as `<Marker>`, with `kind` defaulting to `stop` and `size` to 34.

### `<Polyline>`

A line from `positions` (`[lat, lng][]`) or `geometry` (a GeoJSON LineString). Props: `color`, `weight` (5), `opacity` (0.85), `dashed`, `title` (a sticky tooltip) and `onClick`.

### `<RouteLine>`

A route: the chosen line on top with a white casing, and the alternatives lighter underneath. Clicking an alternative selects it.

| Prop | What |
|---|---|
| `route` | A kana `RouteResult` or `RouteOption` |
| `geometry` / `positions` | A plain line instead |
| `alternatives` | Whether to draw the route's alternatives (default `true`) |
| `selected`, `onSelect(i)` | The chosen option (0 is the main route) |
| `titleOf(option, i)` | Tooltip text for the alternatives |
| `color`, `altColor`, `weight`, `casing` | How it looks |

### `<AreaOutline>`

An area's outline and light fill.

| Prop | What |
|---|---|
| `data` | A GeoJSON geometry, Feature or FeatureCollection. Points are drawn as dots. |
| `tone` | `normal`, `muted`, `hit`, `selected`, `zone` (yellow, for coverage areas) or `warn`. See `AREA_TONES`. |
| `style` | Your own Leaflet path options, applied over the tone |
| `styleFeature(properties)` | A style per feature of a collection, e.g. a paler fill for inactive areas |
| `name` | A popup. For a collection, each feature's `properties.name` is used. |
| `onClick`, `interactive` | |

### `<Circle center radiusM color? dashed? fillOpacity?>`

A circle in metres: an approximate area, or a geofence.

### `<UserLocation accuracy?>`

The blue dot. `<KanaMap locate>` adds it for you. Add it yourself if you set `locate={false}` and use your own button.

## Controls

`<Compass>`, `<LocateButton>` and `<ScaleBar position?>` are what `<KanaMap>` renders. Use them inside your own `<MapOverlay>` to place them differently. `<MapCard onClose? tone?>` is the card style the map uses. `useBearing()` returns the map's live bearing, and `turnTo(map, degrees)` animates a turn.

## `<SearchBox>`

Address search with a dropdown of up to 10 suggestions. Suggestions arrive `delay` ms after the typing stops (2 s by default), or at once on Enter. An older answer still on its way is cancelled. ↑ / ↓ move through the list, Enter picks (or searches now), and Escape closes the list (a second Escape clears the box). Works in English and Bangla. The list has no visible scrollbar.

| Prop | Type | Default | What |
|---|---|---|---|
| `onPick` | `(hit: GeoHit) => void` | — | Called when a suggestion is picked |
| `onSubmit` | `(q) => void` | — | Enter with nothing highlighted |
| `search` | `(q, { lang, near, limit, signal }) => Promise<GeoHit[]>` | the client's | Your own search, e.g. through a proxy with extra params |
| `client` | `KanaClient` | the provider's | |
| `near` | `LatLng` | — | Rank results near this point higher |
| `lang` | `"en" \| "bn"` | the provider's | |
| `value`, `onTextChange` | | | A controlled text: the box shows `value` whenever it changes |
| `query` | `string` | — | Search this at once and open the list, e.g. for a shared `?q=` link |
| `onClear` | | | The ✕ was clicked |
| `delay` | `number` | `2000` | Milliseconds after the last key |
| `minChars` | `number` | `2` | The shortest text that searches |
| `limit` | `number` | `10` | |
| `keepText` | `boolean` | `false` | Picking keeps the typed text, e.g. an address the rider reads |
| `multiline`, `rows` | | | A textarea instead of an input |
| `footer` | `ReactNode` | — | A line under the suggestions |
| `renderItem(hit)` | | | Your own row |
| `label`, `placeholder`, `required`, `name`, `autoFocus`, `className`, `inputClassName`, `inputProps` | | | |

## Selection hooks

### `useHitSelection(client?)`

Returns `{ hit, select, selection, loadingShape }`. Pass `select` to `<SearchBox onPick>` and `selection` to `<SelectionLayer>`. The picked point shows at once. When kana returns the shape, the area's boundary is outlined and the map fits it. The card's ✕ clears the selection.

### `useFeatureOutline(id, client?)`

Returns `{ shape, loading, error }`: a feature's shape from `client.feature(id)`, cached.

### `<SelectionLayer selection card? padBottom? padLeft? cardsBottom?>`

Draws a pin or an area outline, fits it, and shows the name card.

## Directions

```tsx
const d = useDirections({ initial: { from, to, mode: "motorbike" } });
<DirectionsPanel directions={d} />
<KanaMap picking={d.waitingForClick}>
  <DirectionsLayers directions={d} />
</KanaMap>
```

`useDirections({ client?, lang?, initial?, alternatives? })` returns the state: `points`, `mode` / `setMode`, `options`, `route`, `pick`, `chosen` / `choose(i)`, `loading`, `error`, `ready`, `outside`, `picking` / `setPicking(i)`, `waitingForClick`, `focus` / `focusStep(step, i)`, `setFromHit(i, hit)`, `setPoint(i, latLng)` (its address is looked up), `click(lat, lng)`, `myLocation(i)`, `swap()`, `addStop()`, `removeStop(i)`, `reset(start?)` and `locating` / `locError`.

`<DirectionsPanel directions showForm? showResults? className?>` renders the From / To / stop boxes (search, pick on the map, my location, swap), the travel mode, the routes (time, distance, "via …") and the chosen route's steps. Clicking a step focuses the map on it.

`<DirectionsLayers directions padTop? padBottom? padLeft?>` draws the ends and stops (draggable), the routes and the focused step. It fills the boxes from map clicks and fits the route.

## Location

| Export | What |
|---|---|
| `useUserLocation(active?)` | `{ status, fix, heading, error }`. There is one shared watch while any user is mounted. `status` is `ask`, `off`, `starting`, `on`, `blocked` or `unavailable`. |
| `allowLocation()` / `declineLocation()` | Start watching and remember "on", or remember "off" |
| `locateOnce()` | One position: the last fix if it's fresh (30 s), otherwise a new one |
| `feedFix({ lat, lng, accuracy, at, heading?, speed? })` | A position from your own tracking. The dot moves with it. |
| `askCompass()` | iOS asks for the compass separately, and only from a tap |
| `setGeolocationAdapter(adapter)` | Set the position source (e.g. a test stub) |
| `browserGeolocation()` / `capacitorGeolocation(plugin)` | The built-in sources |

The answer is remembered in `localStorage` (`kana-map.location`). Positions stay in the browser and are never sent anywhere.

## Strings

`BN_STRINGS` holds the built-in Bangla words. `makeTranslate(lang, overrides)` builds a translator, and `errorText(err, t)` turns a kana error into words for people.
