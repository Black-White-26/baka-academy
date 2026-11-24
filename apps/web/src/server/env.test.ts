import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SERVER_ONLY_ENV_NAMES } from "@baka/contracts/env";
import { parseServerEnv } from "./env";

describe("parseServerEnv (US-006)", () => {
  it("fails fast with a readable list when required variables are missing/invalid", () => {
    expect(() => parseServerEnv({})).toThrowError(/APP_URL/);
    expect(() => parseServerEnv({ APP_URL: "not a url" })).toThrowError(/Invalid environment/);
  });
  it("treats empty strings as unset", () => {
    const env = parseServerEnv({ APP_URL: "http://localhost:3000", DATABASE_URL: "" });
    expect(env.DATABASE_URL).toBeUndefined();
  });
  it("keeps the bundle-leak script in sync with the contract's server-only names", () => {
    const script = readFileSync(
      new URL("../../../../scripts/check-client-bundle.mjs", import.meta.url),
      "utf8",
    );
    for (const name of SERVER_ONLY_ENV_NAMES.filter((n) => n !== "NODE_ENV")) {
      expect(script).toContain(`"${name}"`);
    }
  });
});
