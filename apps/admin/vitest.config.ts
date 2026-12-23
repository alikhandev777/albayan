import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  // Playwright specs live in e2e/ and run with `pnpm test:e2e`.
  test: { environment: "node", globals: true, include: ["tests/**/*.test.ts"], exclude: ["e2e/**", "node_modules/**"] },
});
