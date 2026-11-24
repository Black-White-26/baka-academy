import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const src = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": src("./src"),
      // `server-only` throws outside the Next.js server bundle; stub it for unit tests.
      "server-only": src("./src/server/server-only-stub.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Password hashing + an in-memory Postgres per test: generous on slow or single-CPU CI runners.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
