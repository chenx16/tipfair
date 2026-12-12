import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**"],
      exclude: ["src/server/generated/**"],
      // json-summary feeds the coverage table in the CI job summary.
      reporter: ["text", "html", "json-summary"],
      // CI fails below this (#33). Lines were 90% when it was set; raise it as coverage grows.
      thresholds: { lines: 70 },
    },
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
