import { describe, expect, it } from "vitest";
import { consumeRateLimit } from "./rate-limit";
import { createTestApp, createTestDb, signIn, signUp, TEST_PASSWORD } from "./testing/test-app";

describe("generic limiter (TC-009)", () => {
  it("allows the limit, blocks beyond it with a retry time, and resets after the window", async () => {
    const db = await createTestDb();
    const t0 = new Date("2026-11-23T10:00:00Z");
    const at = (s: number) => new Date(t0.getTime() + s * 1000);
    for (let i = 0; i < 3; i++) {
      expect(
        (await consumeRateLimit(db, "k", { limit: 3, windowSeconds: 60, now: at(i) })).allowed,
      ).toBe(true);
    }
    const blocked = await consumeRateLimit(db, "k", { limit: 3, windowSeconds: 60, now: at(5) });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(60);
    const fresh = await consumeRateLimit(db, "k", { limit: 3, windowSeconds: 60, now: at(61) });
    expect(fresh.allowed).toBe(true);
    expect(fresh.count).toBe(1);
    // independent keys do not share counters
    expect(
      (await consumeRateLimit(db, "other", { limit: 1, windowSeconds: 60, now: at(5) })).allowed,
    ).toBe(true);
  });
});

describe("sign-in throttling (TC-009)", () => {
  const ip = { "x-forwarded-for": "203.0.113.7" };

  it("locks one identifier after 5 failures from the same address", async () => {
    const app = await createTestApp({ rateLimitEnabled: true });
    await signUp(app, { email: "victim@example.com", name: "V" }, ip);
    for (let i = 0; i < 5; i++) {
      expect((await signIn(app, "victim@example.com", "wrong password here", ip)).status).toBe(401);
    }
    // even the correct password is refused while throttled
    expect((await signIn(app, "victim@example.com", TEST_PASSWORD, ip)).status).toBe(429);
    // a different identifier from the same address is not locked by that rule
    expect((await signIn(app, "someone-else@example.com", "wrong password here", ip)).status).toBe(
      401,
    );
  });

  it("applies the per-address rule across identifiers (10 per minute)", async () => {
    const app = await createTestApp({ rateLimitEnabled: true });
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      statuses.push(
        (
          await signIn(app, `user${i}@example.com`, "wrong password here", {
            "x-forwarded-for": "198.51.100.9",
          })
        ).status,
      );
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10).every((s) => s === 429)).toBe(true);
  });
});
