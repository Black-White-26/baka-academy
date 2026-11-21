import { createHmac, timingSafeEqual } from "node:crypto";

/** HMAC-SHA256 over `${timestamp}.${body}`, hex encoded. Mirrored by workers/tick. */
export function sign(secret: string, timestamp: string, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

export type VerifyResult = "ok" | "bad_signature" | "stale" | "malformed";

export function verifySignature(opts: {
  secret: string;
  timestamp: string | null;
  signature: string | null;
  body: string;
  nowSeconds: number;
  toleranceSeconds?: number;
}): VerifyResult {
  const { secret, timestamp, signature, body, nowSeconds, toleranceSeconds = 120 } = opts;
  if (
    !timestamp ||
    !signature ||
    !/^\d{9,12}$/.test(timestamp) ||
    !/^[0-9a-f]{64}$/.test(signature)
  ) {
    return "malformed";
  }
  if (Math.abs(nowSeconds - Number(timestamp)) > toleranceSeconds) return "stale";
  const expected = Buffer.from(sign(secret, timestamp, body), "hex");
  const given = Buffer.from(signature, "hex");
  return expected.length === given.length && timingSafeEqual(expected, given)
    ? "ok"
    : "bad_signature";
}
