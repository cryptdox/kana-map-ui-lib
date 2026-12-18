import { StrictMode, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "leaflet/dist/leaflet.css";
import "kana-map/style.css";
import "./app.css";
import { createKanaClient } from "kana-map";
import { DirectionsLayers, DirectionsPanel, KanaMap, KanaProvider, SearchBox, SelectionLayer, useDirections, useHitSelection } from "kana-map/react";

/** Search: pick a result — its point, or its area's outline. */
function Explore() {
  const { select, selection } = useHitSelection();
  return (
    <section>
      <SearchBox onPick={select} delay={600} />
      <KanaMap className="map" scale scrollWheelZoom>
        <SelectionLayer selection={selection} />
      </KanaMap>
    </section>
  );
}

/** Directions: From / To, stops, mode, alternatives, steps. */
function Route() {
  const d = useDirections({ initial: { from: { lat: 23.7465, lng: 90.3760 }, to: { lat: 23.7925, lng: 90.4078 }, mode: "motorbike" } });
  return (
    <section className="two">
      <DirectionsPanel directions={d} />
      <KanaMap className="map" picking={d.waitingForClick} scrollWheelZoom>
        <DirectionsLayers directions={d} />
      </KanaMap>
    </section>
  );
}

function App() {
  const [lang, setLang] = useState<"en" | "bn">("en");
  const [dark, setDark] = useState(false);
  // public mode: kana's /api/public/* — no key, no sign-in (limited per address a minute)
  const client = useMemo(() => createKanaClient({ baseUrl: "", public: true, lang }), [lang]);
  return (
    <div data-theme={dark ? "dark" : "light"} className="page">
      <header>
        <h1>kana-map</h1>
        <button onClick={() => setLang(lang === "en" ? "bn" : "en")}>{lang === "en" ? "বাংলা" : "English"}</button>
        <button onClick={() => setDark(!dark)}>{dark ? "Light" : "Dark"}</button>
      </header>
      <KanaProvider client={client} lang={lang}>
        <h2>Search</h2>
        <Explore />
        <h2>Directions</h2>
        <Route />
      </KanaProvider>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
