import { describe, expect, it } from "vitest";
import { healthResponseSchema, problemSchema, serverEnvSchema } from "./index";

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
