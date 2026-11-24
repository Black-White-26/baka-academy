import { describe, expect, it } from "vitest";
import { healthResponseSchema, problemSchema } from "./index";
import { serverEnvSchema } from "./env";

describe("serverEnvSchema", () => {
  it("applies defaults and accepts a minimal valid env", () => {
    const env = serverEnvSchema.parse({ APP_URL: "http://localhost:3000" });
    expect(env.LOG_LEVEL).toBe("info");
    expect(env.NODE_ENV).toBe("development");
  });
  it("rejects a missing APP_URL and short HMAC secrets", () => {
    expect(serverEnvSchema.safeParse({}).success).toBe(false);
    expect(
      serverEnvSchema.safeParse({ APP_URL: "http://x.test", TICK_HMAC_SECRET: "short" }).success,
    ).toBe(false);
  });
});

describe("problemSchema / healthResponseSchema", () => {
  it("validates a problem document", () => {
    expect(
      problemSchema.safeParse({
        type: "about:blank",
        title: "Not found",
        status: 404,
        code: "NOT_FOUND",
        requestId: "r1",
      }).success,
    ).toBe(true);
  });
  it("validates a health response", () => {
    expect(
      healthResponseSchema.safeParse({
        data: { status: "ok", app: "ok", database: "unconfigured", time: new Date().toISOString() },
        meta: { requestId: "r1" },
      }).success,
    ).toBe(true);
  });
});

import {
  isValidTimeZone,
  profilePatchSchema,
  PROFILE_DEFAULTS,
  profileFieldsSchema,
} from "./index";

describe("profile contracts (US-015)", () => {
  it("defaults satisfy the schema and follow the PRD defaults", () => {
    const parsed = profileFieldsSchema.parse(PROFILE_DEFAULTS);
    expect(parsed.reminderLeadMin).toBe(15);
    expect(parsed.graceMin).toBe(10);
    expect(parsed.minCompletionPct).toBe(70);
    expect(parsed.defaultTeacher).toBe("baka");
  });
  it("validates IANA zones", () => {
    expect(isValidTimeZone("Europe/Paris")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
  it("rejects unknown keys (no userId smuggling), missing version and out-of-range values", () => {
    expect(profilePatchSchema.safeParse({ version: 1, userId: "x" }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ timezone: "UTC" }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ version: 1, graceMin: 31 }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ version: 1, minCompletionPct: 49 }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ version: 1, graceMin: 5 }).success).toBe(true);
  });
});
