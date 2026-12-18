import { describe, expect, it } from "vitest";
import { bboxOf, distanceM, formatDistance, formatDuration, inBangladesh, lineOf, parseLatLng } from "kana-map";

describe("geo helpers", () => {
  it("lines, boxes and points", () => {
    expect(lineOf({ type: "LineString", coordinates: [[90.4, 23.7], [90.5, 23.8]] })).toEqual([[23.7, 90.4], [23.8, 90.5]]);
    expect(lineOf(null)).toEqual([]);
    expect(bboxOf({ type: "Polygon", coordinates: [[[90, 23], [91, 23], [91, 24], [90, 23]]] })).toEqual([90, 23, 91, 24]);
    expect(inBangladesh(23.78, 90.4)).toBe(true);
    expect(inBangladesh(28, 90)).toBe(false);
    expect(parseLatLng("23.75, 90.37")).toEqual({ lat: 23.75, lng: 90.37 });
    expect(Math.round(distanceM({ lat: 23.7, lng: 90.4 }, { lat: 23.8, lng: 90.4 }))).toBe(11120);
  });
  it("formats in English and Bangla", () => {
    expect(formatDistance(850)).toBe("850 m");
    expect(formatDistance(9300, "bn")).toBe("৯.৩ কিমি");
    expect(formatDuration(5100)).toBe("1 h 25 min");
    expect(formatDuration(1080, "bn")).toBe("১৮ মিনিট");
    expect(formatDistance(null)).toBe("—");
  });
});
