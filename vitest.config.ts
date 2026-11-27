import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@bynder/shared-types": resolve(__dirname, "packages/shared-types/src/index.ts"),
      "@bynder/analytics-domain": resolve(__dirname, "packages/analytics-domain/src/index.ts"),
      "@bynder/bynder-client": resolve(__dirname, "packages/bynder-client/src/index.ts")
    }
  },
  test: {
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["**/node_modules/**", "**/dist/**", "e2e/**"],
    environmentMatchGlobs: [["apps/frontend/**/*.test.tsx", "jsdom"]]
  }
});
