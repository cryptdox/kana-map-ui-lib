// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { createKanaClient } from "kana-map";
import { AreaOutline, FitBounds, KanaMap, KanaProvider, Marker, NumberedMarker, RouteLine, SearchBox } from "../src/react";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("render", () => {
  it("a map with layers, controls and a search box (Bangla)", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ success: true, data: { items: [] } })));
    const client = createKanaClient({ baseUrl: "http://kana.test", public: true, fetch });
    const box = document.createElement("div");
    document.body.appendChild(box);
    const root = createRoot(box);
    await act(async () => {
      root.render(
        <KanaProvider client={client} lang="bn">
          <SearchBox onPick={() => undefined} />
          <KanaMap style={{ height: 300, width: 400 }} scale>
            <Marker position={{ lat: 23.78, lng: 90.4 }} kind="hub" title="Hub" />
            <NumberedMarker n={2} position={[23.79, 90.41]} />
            <RouteLine positions={[[23.78, 90.4], [23.79, 90.41]]} />
            <AreaOutline data={{ type: "Polygon", coordinates: [[[90.4, 23.7], [90.5, 23.7], [90.5, 23.8], [90.4, 23.7]]] }} tone="zone" name="Area" />
            <FitBounds points={[[23.78, 90.4], [23.79, 90.41]]} />
          </KanaMap>
        </KanaProvider>
      );
    });
    for (let i = 0; i < 40 && !box.querySelector(".km-pin"); i++) await act(async () => void (await new Promise((r) => setTimeout(r, 50))));
    expect(box.querySelector(".leaflet-container")).not.toBeNull();
    expect(box.querySelectorAll(".km-pin").length).toBe(2);
    expect(box.querySelector(".km-pin-label")?.textContent).toBe("2");
    expect(box.querySelector(".km-compass")?.textContent).toContain("উ");
    expect(box.querySelector(".tile-placeholder, .leaflet-tile-pane")).not.toBeNull();
    expect((box.querySelector(".km-search-input") as HTMLInputElement).placeholder).toBe("ঠিকানা বা জায়গা খুঁজুন");
    await act(async () => root.unmount());
  });
});
