import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { applyRefresh, clampNextDue, SAFETY_INTERVAL_SECONDS, shouldTick } from "./gate";
import { hmacHex } from "./index";

describe("gate decisions (TC-006: nothing due => no app call => database stays asleep)", () => {
  const now = 1_800_000_000;
  it("does not tick while the next due time is more than the lead away", () => {
    expect(shouldTick(now, now + 600)).toBe(false);
    expect(shouldTick(now, now + 61)).toBe(false);
  });
  it("ticks within the lead window, when overdue, and on bootstrap", () => {
    expect(shouldTick(now, now + 60)).toBe(true);
    expect(shouldTick(now, now - 5)).toBe(true);
    expect(shouldTick(now, null)).toBe(true);
  });
  it("simulates a day: only the due minutes and hourly safety ticks wake the app", () => {
    let next: number | null = now + SAFETY_INTERVAL_SECONDS;
    let wakes = 0;
    for (let m = 0; m < 24 * 60; m++) {
      const t = now + m * 60;
      if (shouldTick(t, next)) {
        wakes++;
        next = clampNextDue(t, t + SAFETY_INTERVAL_SECONDS); // idle app answers "in an hour"
      }
    }
    expect(wakes).toBeLessThanOrEqual(25); // not 1,440
  });
  it("clamps the app's answer and only lets refresh pull the tick forward", () => {
    expect(clampNextDue(now, now - 100)).toBe(now + 30);
    expect(clampNextDue(now, now + 999_999)).toBe(now + SAFETY_INTERVAL_SECONDS);
    expect(applyRefresh(now + 3000, now + 100)).toBe(now + 100);
    expect(applyRefresh(now + 100, now + 3000)).toBe(now + 100);
    expect(applyRefresh(null, now + 5)).toBe(now + 5);
  });
});

describe("worker HMAC is compatible with the app's verifier", () => {
  it("produces the same signature as node:crypto", async () => {
    const secret = "k".repeat(40);
    const expected = createHmac("sha256", secret).update("1800000000.{}").digest("hex");
    expect(await hmacHex(secret, "1800000000.{}")).toBe(expected);
  });
});
