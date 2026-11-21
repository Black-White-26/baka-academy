import { describe, expect, it } from "vitest";
import { sign, verifySignature } from "./hmac";
import { createTickHandler } from "./tick";

const SECRET = "s".repeat(40);
const NOW = 1_800_000_000;

function tickRequest(opts: { secret?: string; ts?: number; body?: string }) {
  const ts = String(opts.ts ?? NOW);
  const body = opts.body ?? "{}";
  return new Request("http://app.test/api/internal/tick", {
    method: "POST",
    body,
    headers: { "x-timestamp": ts, "x-signature": sign(opts.secret ?? SECRET, ts, body) },
  });
}

describe("verifySignature", () => {
  it("accepts a valid signature and rejects tampering, staleness and malformed input", () => {
    const sig = sign(SECRET, String(NOW), "{}");
    const base = {
      secret: SECRET,
      timestamp: String(NOW),
      signature: sig,
      body: "{}",
      nowSeconds: NOW,
    };
    expect(verifySignature(base)).toBe("ok");
    expect(verifySignature({ ...base, body: '{"x":1}' })).toBe("bad_signature");
    expect(verifySignature({ ...base, nowSeconds: NOW + 500 })).toBe("stale");
    expect(verifySignature({ ...base, signature: "zz" })).toBe("malformed");
    expect(verifySignature({ ...base, timestamp: null })).toBe("malformed");
  });
});

describe("tick handler (TC-006 groundwork)", () => {
  const handler = createTickHandler({ secret: SECRET, nowSeconds: () => NOW, logLevel: "error" });
  it("accepts a signed tick once and rejects a replay", async () => {
    const first = await handler(tickRequest({ ts: NOW - 1 }));
    expect(first.status).toBe(200);
    const json = (await first.json()) as { data: { nextDueAt: number } };
    expect(json.data.nextDueAt).toBe(NOW + 3600);
    const replay = await handler(tickRequest({ ts: NOW - 1 }));
    expect(replay.status).toBe(401);
  });
  it("rejects a wrong secret and a stale timestamp with problem+json", async () => {
    const wrong = await handler(tickRequest({ secret: "x".repeat(40), ts: NOW - 2 }));
    expect(wrong.status).toBe(401);
    expect(wrong.headers.get("content-type")).toContain("application/problem+json");
    const stale = await handler(tickRequest({ ts: NOW - 1000 }));
    expect(stale.status).toBe(401);
  });
  it("returns 503 when no secret is configured", async () => {
    const h = createTickHandler({ secret: undefined, nowSeconds: () => NOW, logLevel: "error" });
    expect((await h(tickRequest({}))).status).toBe(503);
  });
});
