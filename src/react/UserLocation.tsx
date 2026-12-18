import { useEffect, useRef } from "react";
import L from "leaflet";
import { useMap } from "./map-context";
import { useUserLocation } from "./location";
import { useBearing } from "./controls";

const ME_ICON = () =>
  L.divIcon({
    className: "",
    html: '<div class="km-me"><span class="km-me-cone"></span><span class="km-me-dot"></span></div>',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });

/**
 * The viewer's position: a blue dot, its accuracy circle and — when the heading is known — a cone pointing where the
 * phone faces (on a turned map too). Drawn with Leaflet directly (it moves every second). `<KanaMap locate>` adds it;
 * add it yourself with `locate={false}` and your own button.
 */
export function UserLocation({ accuracy = true }: { /** draw the accuracy circle (default true) */ accuracy?: boolean }) {
  const map = useMap();
  const loc = useUserLocation(true);
  const layers = useRef<{ dot: L.Marker; ring: L.Circle | null } | null>(null);
  const fix = loc.fix;
  useEffect(() => {
    if (!fix) return;
    if (!layers.current) {
      const ring = accuracy ? L.circle([fix.lat, fix.lng], { radius: fix.accuracy, className: "km-me-ring", color: "#0097e6", weight: 1, opacity: 0.5, fillColor: "#00a8ff", fillOpacity: 0.12, interactive: false }).addTo(map) : null;
      const dot = L.marker([fix.lat, fix.lng], { icon: ME_ICON(), interactive: false, keyboard: false, zIndexOffset: 1000 }).addTo(map);
      layers.current = { dot, ring };
    } else {
      layers.current.dot.setLatLng([fix.lat, fix.lng]);
      layers.current.ring?.setLatLng([fix.lat, fix.lng]).setRadius(fix.accuracy);
    }
  }, [map, fix, accuracy]);
  useEffect(
    () => () => {
      layers.current?.dot.remove();
      layers.current?.ring?.remove();
      layers.current = null;
    },
    [map]
  );
  const bearing = useBearing();
  useEffect(() => {
    const el = layers.current?.dot.getElement()?.querySelector<HTMLElement>(".km-me-cone");
    if (!el) return;
    el.style.display = loc.heading == null ? "none" : "block";
    if (loc.heading != null) el.style.transform = `rotate(${loc.heading + bearing}deg)`;
  }, [loc.heading, bearing, fix]);
  return null;
}
