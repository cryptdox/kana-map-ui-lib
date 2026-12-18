import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "kana-map": path.resolve(__dirname, "src/index.ts") } },
  test: { include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"] },
});
