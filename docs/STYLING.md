# Styling

```ts
import "leaflet/dist/leaflet.css";
import "kana-map/style.css"; // after Leaflet's
```

`kana-map/style.css` is plain CSS and doesn't need Tailwind. Every class starts with `km-` and every colour is a CSS variable.

## Variables

| Variable | Default (Cryptdox flat UI) | Used for |
|---|---|---|
| `--kana-brand` | `#00a8ff` | Primary buttons, active states, icons |
| `--kana-brand-strong` | `#0097e6` | Hover states, links |
| `--kana-surface` | `#ffffff` | Buttons, cards, dropdowns, popups |
| `--kana-bg` | `#f5f6fa` | The map's background before tiles load |
| `--kana-ink` / `--kana-ink-2` | `#2f3640` / `#353b48` | Text |
| `--kana-heading` | `#192a56` | Card titles, totals |
| `--kana-muted` | `#718093` | Secondary text |
| `--kana-line` | `#dcdde1` | Borders |
| `--kana-danger` | `#e84118` | Errors, the destination dot |
| `--kana-ok` | `#44bd32` | The fastest route, the start dot |
| `--kana-warn` | `#fbc531` | Warning cards |
| `--kana-navy` | `#192a56` | Stop numbers |
| `--kana-north` | `#e84118` | The compass's north needle |
| `--kana-on-brand` | `#ffffff` | Text on brand buttons |
| `--kana-radius` | `12px` | Corners |
| `--kana-shadow` | soft navy | Buttons, cards |
| `--kana-font` | `inherit` | The font family |
| `--kana-z` | `1000` | Overlays above the tiles |

Map them to your theme's tokens:

```css
:root,
:root[data-theme="dark"] {
  --kana-brand: var(--color-brand);
  --kana-surface: var(--color-surface);
  --kana-ink: var(--color-ink);
  --kana-muted: var(--color-muted);
  --kana-line: var(--color-line);
  /* … */
}
```

Include the `:root[data-theme="dark"]` selector even if your dark mode only swaps your own tokens. Its higher specificity makes your mapping win over the package's built-in dark values.

Pin and line colours come from props (`kind`, `color`, `tone`, `style`), because they carry meaning: a hub is blue and a home is red.

## Dark mode

The package switches to its dark values under `[data-theme="dark"]`, `.dark` or `[data-kana-theme="dark"]` on any ancestor. If you map the variables to your theme's tokens (see above), your dark mode applies by itself. Tiles stay as kana draws them.

## No scrollbars

The search dropdown and the directions results scroll without a visible scrollbar (`scrollbar-width: none` and `::-webkit-scrollbar { display: none }`). They still scroll with the wheel, touch and keyboard.

## Sizes

`<KanaMap>` takes its size from your `className` or `style`, so give it a height. Controls are 40–44 px touch targets. Use `uiTop` and `uiBottom` to keep the controls and cards clear of a floating bar or a bottom sheet, and `FitBounds`' `padTop` / `padBottom` / `padLeft` so fitted content isn't hidden behind them.

## Bangla

- `<KanaProvider lang="bn">` switches the UI's words, the compass letters (উ / পূ / দ / প), digits (১২৩), distances (৮৫০ মি, ৯.৩ কিমি) and durations (১ ঘণ্টা ২৫ মিনিট).
- kana's own answers follow the language too: place names (`nameBn`), step instructions ("ডানে ঘুরুন …"), road names and route summaries ("মিরপুর রোড হয়ে"). Pass the same `lang` to the client or to each call.
- Search accepts Bangla text ("ধানমন্ডি ২৭") in either language mode.
- Override or add strings: `<KanaProvider strings={{ bn: { "Show my location": "আমি কোথায়" }, en: { "Allow location": "Turn on location" } }}>`. The keys are the English text. `BN_STRINGS` lists them all.
- Use a font with Bangla glyphs in your app (e.g. "Hind Siliguri"). `--kana-font` inherits it.
