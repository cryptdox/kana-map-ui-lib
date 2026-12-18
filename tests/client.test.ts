import { describe, expect, it, vi } from "vitest";
import { createKanaClient, isRateLimited, KanaError, queryString } from "kana-map";

type Call = { url: string; init: RequestInit };
const envelope = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(status < 400 ? { success: true, status, message: "ok", data } : { success: false, status, message: data }), { status, headers: { "content-type": "application/json", ...headers } });

function mock(...answers: (Response | (() => Response) | Error)[]) {
  const calls: Call[] = [];
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const a = answers.length > 1 ? answers.shift()! : answers[0];
    if (a instanceof Error) throw a;
    return typeof a === "function" ? a() : a.clone();
  });
  return { fetch, calls, headers: (i = 0) => calls[i].init.headers as Record<string, string> };
}

describe("queryString", () => {
  it("leaves out empty values and writes points as lat,lng", () => {
    expect(queryString({ q: "dhanmondi 27", a: undefined, b: null, c: "", near: { lat: 23.7, lng: 90.4 }, n: 0, f: false })).toBe("?q=dhanmondi+27&near=23.7%2C90.4&n=0&f=false");
    expect(queryString({})).toBe("");
  });
});

describe("URLs", () => {
  it("tenant paths, the envelope unwrapped", async () => {
    const m = mock(envelope({ items: [{ id: "N1", name: "Gulshan" }] }));
    const kana = createKanaClient({ baseUrl: "http://kana.test/", apiKey: "kna_live_x", fetch: m.fetch, lang: "bn" });
    const r = await kana.search("gulshan", { near: { lat: 23.79, lng: 90.41 }, limit: 5 });
    expect(m.calls[0].url).toBe("http://kana.test/api/geocode/search?q=gulshan&near=23.79%2C90.41&limit=5&lang=bn");
    expect(r.items[0].name).toBe("Gulshan");
    expect(r.query).toBe("gulshan");
  });

  it("public paths cap the search at 10 and refuse tenant-only calls", async () => {
    const m = mock(envelope({ items: [] }));
    const kana = createKanaClient({ baseUrl: "http://kana.test", public: true, fetch: m.fetch });
    await kana.search("x", { limit: 50 });
    expect(m.calls[0].url).toBe("http://kana.test/api/public/search?q=x&limit=10");
    await expect(kana.optimize({ start: { lat: 1, lng: 2 }, stops: [] })).rejects.toMatchObject({ code: "unsupported" });
    expect(kana.tilesUrl()).toBe("http://kana.test/tiles/{z}/{x}/{y}.png");
    expect(kana.tilesUrl({ version: 3 })).toBe("http://kana.test/tiles/{z}/{x}/{y}.png?v=3");
  });

  it("routes with mode, via, alternatives, steps and lang", async () => {
    const m = mock(envelope({ distanceM: 10, durationS: 5, geometry: null }));
    const kana = createKanaClient({ baseUrl: "", fetch: m.fetch });
    await kana.route({ from: { lat: 23.7, lng: 90.3 }, to: { lat: 23.8, lng: 90.4 }, via: [{ lat: 23.75, lng: 90.35 }, { lat: 23.76, lng: 90.36 }], mode: "walk", alternatives: 0, steps: false, lang: "en" });
    expect(m.calls[0].url).toBe("/api/route?from=23.7%2C90.3&to=23.8%2C90.4&mode=walk&via=23.75%2C90.35%3B23.76%2C90.36&alternatives=0&steps=false&lang=en");
  });

  it("an app's proxy: its own paths and an adapter", async () => {
    const m = mock(envelope({ items: [{ label: "Road 27", name: null, kind: "road", type: "primary", lat: 23.75, lng: 90.37, upazila: null, district: "Dhaka", confidence: 0.9 }] }));
    const kana = createKanaClient({
      baseUrl: "/api/v1",
      fetch: m.fetch,
      getToken: () => "tok",
      org: "acme",
      paths: { search: "/geocode/search", feature: null },
      adapt: { search: (raw) => ({ query: "", normalized: "", context: [], searched: "", tookMs: 0, items: (raw as { items: { label: string; name: string | null; lat: number; lng: number }[] }).items.map((i) => ({ ...i, id: `${i.lat},${i.lng}`, name: i.name ?? i.label }) as never) }) },
    });
    const r = await kana.search("road 27");
    expect(m.calls[0].url).toBe("/api/v1/geocode/search?q=road+27");
    expect(m.headers()).toMatchObject({ authorization: "Bearer tok", "x-org": "acme" });
    expect(r.items[0]).toMatchObject({ id: "23.75,90.37", name: "Road 27" });
    await expect(kana.feature("W1")).rejects.toMatchObject({ code: "unsupported" });
  });

  it("places and zones: CRUD, near, contains, upsert by externalRef", async () => {
    const m = mock(
      envelope({ items: [], total: 0, offset: 0, limit: 1 }), // byExternalRef → none
      envelope({ id: "p1" }) // create
    );
    const kana = createKanaClient({ baseUrl: "http://k", apiKey: "kna_live_x", fetch: m.fetch });
    const p = await kana.places.upsert({ name: "Hub", type: "HUB", latitude: 23.7, longitude: 90.4, externalRef: "hub-1" });
    expect(p.id).toBe("p1");
    expect(m.calls[0].url).toBe("http://k/api/places?externalRef=hub-1&limit=1");
    expect(m.calls[1].init.method).toBe("POST");
    expect(JSON.parse(m.calls[1].init.body as string)).toMatchObject({ country: "BD", externalRef: "hub-1" });
    expect(m.headers(1)).toMatchObject({ "x-api-key": "kna_live_x", "content-type": "application/json" });

    const z = mock(envelope({ point: { lat: 1, lng: 2 }, items: [{ id: "z1", externalRef: "a1" }] }));
    const k2 = createKanaClient({ baseUrl: "http://k", apiKey: "k", fetch: z.fetch });
    const at = await k2.zones.contains(23.7, 90.4);
    expect(z.calls[0].url).toBe("http://k/api/zones/contains?lat=23.7&lng=90.4");
    expect(at.items[0].externalRef).toBe("a1");
    await k2.zones.setActive("z1", false);
    expect(z.calls[1]).toMatchObject({ url: "http://k/api/zones/z1", init: { method: "PUT", body: '{"isActive":false}' } });
    await k2.places.near(23.7, 90.4, { radius: 500, type: "PICKUP" });
    expect(z.calls[2].url).toBe("http://k/api/places?radius=500&type=PICKUP&lat=23.7&lng=90.4");
  });

  it("upsert falls through a 404 on the known id", async () => {
    const m = mock(envelope("Zone not found", 404), envelope({ items: [{ id: "z9", externalRef: "a1" }], total: 1 }), envelope({ id: "z9" }));
    const kana = createKanaClient({ baseUrl: "http://k", apiKey: "k", fetch: m.fetch });
    const z = await kana.zones.upsert({ name: "A", geometry: { type: "Polygon", coordinates: [] }, externalRef: "a1" }, "gone");
    expect(z.id).toBe("z9");
    expect(m.calls.map((c) => `${c.init.method} ${c.url}`)).toEqual(["PUT http://k/api/zones/gone", "GET http://k/api/zones?search=a1&geometry=false&limit=100", "PUT http://k/api/zones/z9"]);
  });
});

describe("errors", () => {
  it("429 becomes a rate_limited KanaError with Retry-After", async () => {
    const m = mock(envelope("Too many route calls", 429, { "retry-after": "37" }));
    const kana = createKanaClient({ baseUrl: "", public: true, fetch: m.fetch });
    const e = await kana.route({ from: { lat: 23, lng: 90 }, to: { lat: 23.1, lng: 90.1 } }).catch((x) => x);
    expect(e).toBeInstanceOf(KanaError);
    expect(isRateLimited(e)).toBe(true);
    expect(e).toMatchObject({ status: 429, code: "rate_limited", retryAfter: 37, message: "Too many route calls" });
  });

  it("other statuses keep kana's message; feature 404 is null", async () => {
    const m = mock(envelope("No road within 3 km", 422), envelope("Not found", 404));
    const kana = createKanaClient({ baseUrl: "", fetch: m.fetch });
    await expect(kana.route({ from: { lat: 23, lng: 90 }, to: { lat: 23.1, lng: 90.1 } })).rejects.toMatchObject({ status: 422, code: "http", message: "No road within 3 km" });
    expect(await kana.feature("W1")).toBeNull();
  });

  it("network failure and timeout", async () => {
    const m = mock(new TypeError("fetch failed"));
    const kana = createKanaClient({ baseUrl: "", fetch: m.fetch });
    await expect(kana.whoami()).rejects.toMatchObject({ code: "network", status: 0 });
    const slow = createKanaClient({ baseUrl: "", timeoutMs: 20, fetch: (_u, init) => new Promise((_ok, no) => init.signal!.addEventListener("abort", () => no(new Error("aborted")))) });
    await expect(slow.whoami()).rejects.toMatchObject({ code: "timeout" });
  });

  it("the caller's abort", async () => {
    const ctl = new AbortController();
    const kana = createKanaClient({ baseUrl: "", fetch: (_u, init) => new Promise((_ok, no) => init.signal!.addEventListener("abort", () => no(new Error("aborted")))) });
    const p = kana.search("x", { signal: ctl.signal });
    ctl.abort();
    await expect(p).rejects.toMatchObject({ code: "aborted" });
  });

  it("retries GETs on 5xx and 429 (waiting Retry-After), never POSTs by default", async () => {
    const m = mock(envelope("boom", 503), envelope("slow down", 429, { "retry-after": "1" }), envelope({ orgId: "o" }));
    const kana = createKanaClient({ baseUrl: "", fetch: m.fetch, retry: { retries: 2, backoffMs: 1 } });
    vi.useFakeTimers();
    const p = kana.whoami();
    await vi.runAllTimersAsync();
    vi.useRealTimers();
    expect(await p).toEqual({ orgId: "o" });
    expect(m.calls).toHaveLength(3);

    const post = mock(envelope("boom", 503));
    const k2 = createKanaClient({ baseUrl: "", apiKey: "k", fetch: post.fetch, retry: 3 });
    await expect(k2.matrix([{ lat: 1, lng: 2 }])).rejects.toMatchObject({ status: 503 });
    expect(post.calls).toHaveLength(1);
  });

  it("extra headers, static or per call", async () => {
    const m = mock(envelope({}));
    const kana = createKanaClient({ baseUrl: "", fetch: m.fetch, headers: async () => ({ "x-trace": "1" }) });
    await kana.whoami();
    expect(m.headers()).toMatchObject({ "x-trace": "1", accept: "application/json" });
  });
});
