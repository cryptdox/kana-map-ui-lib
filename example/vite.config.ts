import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// kana-map is linked from the parent folder: one React, one Leaflet. /api and /tiles go to a local kana (public mode
// needs no key). KANA_URL=https://… pnpm dev for another kana.
export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ["react", "react-dom", "leaflet", "leaflet-rotate"] },
  server: {
    port: 5174,
    proxy: {
      "/api": process.env.KANA_URL ?? "http://localhost:4040",
      "/tiles": process.env.KANA_URL ?? "http://localhost:4040",
    },
  },
});
