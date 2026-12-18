# Recipes

## Booking: a pin and address autocomplete through your backend

The merchant types the address and picks a suggestion, which places the pin. They can also click or drag the pin, and the address is filled in from kana's "what's here". The kana key stays on your server.

```tsx
const kana = useMemo(
  () =>
    createKanaClient({
      baseUrl: "/api/v1",
      org: slug,
      fetch: authFetch, // your fetch that adds the person's token
      paths: { search: "/geocode/search", reverse: "/geocode/reverse", feature: null, route: null },
      adapt: { search: (raw) => ({ query: "", normalized: "", context: [], searched: "", tookMs: 0, items: raw.items.map(toGeoHit) }) },
    }),
  [slug]
);
const [address, setAddress] = useState("");
const [pin, setPin] = useState<LatLng | null>(null);
const drop = async (lat: number, lng: number) => {
  setPin({ lat, lng });
  const r = await kana.reverse(lat, lng).catch(() => null);
  if (r?.addressLine && !address) setAddress(r.addressLine);
};

<SearchBox
  client={kana}
  label="Address"
  value={address}
  onTextChange={setAddress}
  onPick={(h) => setPin({ lat: h.lat, lng: h.lng })}
  search={async (q, o) => (await kana.search(q, { ...o, params: { pickupPoint } })).items}
  multiline
  keepText
  minChars={3}
  delay={350}
  footer="Pick one to place the pin — your text stays as typed"
/>
<KanaMap className="h-72" onPick={drop} picking>
  {pin && <Marker position={pin} kind="home" draggable onMove={drop} />}
  <FitBounds points={pin ? [pin] : []} singleZoom={14} />
</KanaMap>
```

## A run's route with ETAs

```tsx
import { formatDistance, formatDuration } from "kana-map";

const plan = await kana.optimize({ start: hub, stops: stops.map((s) => s.at), mode: "motorbike" }); // on the server
// plan.order: the visiting order; plan.legs[i]: the leg to each stop, with cumulative distance and time; plan.geometry: the road line

<KanaMap className="h-72" scale>
  <RouteLine geometry={plan.geometry} />
  <Marker position={hub} kind="hub" title="Hub" />
  {plan.order.map((stopIndex, k) => {
    const leg = plan.legs[k];
    const eta = new Date(startAt.getTime() + leg.cumulativeDurationS * 1000);
    return (
      <NumberedMarker
        key={stopIndex}
        n={k + 1}
        position={stops[stopIndex].at}
        kind="home"
        title={stops[stopIndex].name}
        subtitle={`${formatDistance(leg.distanceM, lang)} · ${formatDuration(leg.durationS, lang)} · ${eta.toLocaleTimeString()}`}
      />
    );
  })}
  <FitBounds points={[hub, ...stops.map((s) => s.at)]} geometries={plan.geometry ? [plan.geometry] : []} />
</KanaMap>
```

## An area's outline from a search result

```tsx
function FindArea() {
  const { select, selection, loadingShape } = useHitSelection(); // client from <KanaProvider>
  return (
    <>
      <SearchBox onPick={select} placeholder="A district, a park, a building…" />
      <KanaMap className="h-96">
        <SelectionLayer selection={selection} />
      </KanaMap>
    </>
  );
}
```

To draw a shape yourself, use `useFeatureOutline(hit.id)` and `<AreaOutline data={shape.geometry} />`. Your own coverage areas, served by your API, work the same way: `<AreaOutline data={featureCollection} tone="zone" styleFeature={(p) => (p?.isActive === false ? { fillOpacity: 0.05 } : undefined)} />`.

## A directions panel

```tsx
function Directions() {
  const d = useDirections({ initial: { to: { lat: 23.7925, lng: 90.4078 }, toText: "Gulshan 2" } });
  return (
    <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
      <DirectionsPanel directions={d} />
      <KanaMap className="h-[640px]" picking={d.waitingForClick} scrollWheelZoom>
        <DirectionsLayers directions={d} />
      </KanaMap>
    </div>
  );
}
```

On a phone, render `<DirectionsPanel showResults={false}>` above the map and `<DirectionsPanel showForm={false}>` in a bottom sheet over it. Pass the sheet's height as `<DirectionsLayers padBottom>`.

## A backend zone lookup ("which area is this address in?")

```ts
import { createKanaClient, isKanaError } from "kana-map";

const kana = createKanaClient({ baseUrl: process.env.KANA_URL!, apiKey: process.env.KANA_API_KEY!, retry: 1 });

export async function areaOf(address: string, near?: { lat: number; lng: number }) {
  const { items } = await kana.search(address, { near, limit: 3 });
  const best = items[0];
  if (!best || best.confidence < 0.5) return null;
  const zones = await kana.zones.contains(best.lat, best.lng); // your zones carry your ids as externalRef
  return { point: best, areaIds: zones.items.map((z) => z.externalRef).filter(Boolean) };
}

// keep kana in step with your rows (idempotent by your id)
await kana.places.upsert({ name: "Mirpur hub", type: "HUB", latitude: 23.8, longitude: 90.36, externalRef: hub.id }, hub.kanaPlaceId);
await kana.zones.upsert({ name: "Savar, Dhaka", geometry, externalRef: area.id }, area.kanaZoneId);
```

## A distance matrix

```ts
const points = [hub, ...stops];
const m = await kana.matrix(points, { mode: "motorbike" });
// m.durations[i][j]: seconds from points[i] to points[j] (null: no route)
const nearestToHub = stops
  .map((s, i) => ({ s, t: m.durations[0][i + 1] }))
  .filter((x) => x.t !== null)
  .sort((a, b) => a.t! - b.t!)[0];
```

## Handling the public map's limit

```tsx
const kana = createKanaClient({ baseUrl: KANA, public: true, getToken: () => session?.accessToken }); // signed in: 3× the limit
try {
  await kana.route({ from, to });
} catch (e) {
  if (isRateLimited(e)) toast(`Too many requests — try again in ${e.retryAfter ?? 60} s`);
}
```

`<SearchBox>` and `<DirectionsPanel>` already show this message, in English or Bangla.
