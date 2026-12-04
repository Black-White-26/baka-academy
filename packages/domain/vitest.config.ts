import { defineConfig } from "vitest/config";

export default defineConfig({
  // The placement simulations run thousands of synthetic tests (seconds on a slow CI runner).
  test: { testTimeout: 60_000 },
});
