import { createHmac, randomBytes } from "node:crypto";
import { RECOVERY_CODE_COUNT } from "@baka/contracts";

// Crockford base32 (no I, L, O, U): 10 characters = 50 bits per code; display as XXXXX-XXXXX.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  return Array.from({ length: count }, () => {
    const bytes = randomBytes(10);
    let out = "";
    for (const b of bytes) out += ALPHABET[b % 32];
    return `${out.slice(0, 5)}-${out.slice(5)}`;
  });
}

/** Tolerant input: case, dashes, spaces and Crockford look-alikes (O->0, I/L->1). */
export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
}

/** Keyed hash (HMAC-SHA256 with the server secret) so a database leak alone cannot confirm guesses. */
export function hashRecoveryCode(secret: string, code: string): string {
  return createHmac("sha256", secret)
    .update(`recovery:${normalizeRecoveryCode(code)}`)
    .digest("hex");
}
