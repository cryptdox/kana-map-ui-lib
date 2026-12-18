import { copyFileSync } from "node:fs";
import { defineConfig } from "tsup";

export default defineConfig({
  entry: { index: "src/index.ts", react: "src/react/index.ts" },
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2020",
  // "kana-map" = the core entry: the React entry imports it instead of bundling a second copy.
  external: ["react", "react-dom", "react/jsx-runtime", "leaflet", "leaflet-rotate", "kana-map"],
  onSuccess: async () => {
    copyFileSync("src/react/style.css", "dist/style.css");
  },
});
