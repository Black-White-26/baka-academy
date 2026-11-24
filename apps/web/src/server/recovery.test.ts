import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { RECOVERY_CODE_COUNT } from "@baka/contracts";
import { recoveryCode, session } from "./db/schema";
import { createRecoveryCodesRoutes, createRecoveryRoutes } from "./routes/account";
import { createMeRoutes } from "./routes/profile";
import { generateRecoveryCodes, hashRecoveryCode, normalizeRecoveryCode } from "./recovery-codes";
import { createTestApp, makeRequest, signIn, signUp, TEST_PASSWORD } from "./testing/test-app";

const NEW_PASSWORD = "a brand new long password";

describe("recovery code primitives", () => {
  it("generates 10 unique, well-formed codes and normalises look-alike input", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(RECOVERY_CODE_COUNT);
    expect(new Set(codes).size).toBe(RECOVERY_CODE_COUNT);
    for (const c of codes) expect(c).toMatch(/^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/);
    expect(normalizeRecoveryCode("ab-oil c")).toBe(normalizeRecoveryCode("AB011C"));
    expect(hashRecoveryCode("secret-a", "ABCDE-FGHJK")).not.toBe(
      hashRecoveryCode("secret-b", "ABCDE-FGHJK"),
    );
  });
});

describe("account recovery without e-mail (TC-015)", () => {
  async function setup() {
    const app = await createTestApp();
    const { cookie, userId } = await signUp(app, { email: "r@example.com", name: "Rae" });
    const gen = createRecoveryCodesRoutes(app);
    const recover = createRecoveryRoutes(app);
    const codes = async () =>
      (
        (await (
          await gen.POST(makeRequest(app, "POST", "/api/v1/account/recovery-codes", { cookie }))
        ).json()) as { data: { codes: string[] } }
      ).data.codes;
    const use = (email: string, code: string, newPassword = NEW_PASSWORD, ip = "192.0.2.10") =>
      recover.POST(
        makeRequest(app, "POST", "/api/v1/account/recovery", {
          json: { email, code, newPassword },
          origin: null,
          headers: { "x-forwarded-for": ip },
        }),
      );
    return { app, cookie, userId, codes, use };
  }

  it("stores only hashes, resets the password once, signs out other sessions and rejects reuse", async () => {
    const { app, userId, cookie, codes, use } = await setup();
    const list = await codes();
    expect(list).toHaveLength(10);
    const stored = await app.db.select().from(recoveryCode).where(eq(recoveryCode.userId, userId));
    expect(stored).toHaveLength(10);
    for (const row of stored)
      for (const c of list) expect(row.codeHash).not.toContain(normalizeRecoveryCode(c));

    const ok = await use("r@example.com", list[0] as string);
    expect(ok.status).toBe(204);
    expect((await signIn(app, "r@example.com", NEW_PASSWORD)).status).toBe(200);
    expect((await signIn(app, "r@example.com", TEST_PASSWORD)).status).toBe(401);
    // existing session was revoked by the reset
    const me = await createMeRoutes(app).GET(makeRequest(app, "GET", "/api/v1/me", { cookie }));
    expect(me.status).toBe(401);
    // the same code cannot be used twice
    expect((await use("r@example.com", list[0] as string, "another long password!")).status).toBe(
      401,
    );
    // a different unused code still works
    expect(
      (await use("r@example.com", list[1] as string, "yet another long password")).status,
    ).toBe(204);
  });

  it("regeneration invalidates every earlier code", async () => {
    const { codes, use } = await setup();
    const first = await codes();
    const second = await codes();
    expect((await use("r@example.com", first[0] as string)).status).toBe(401);
    expect((await use("r@example.com", second[0] as string)).status).toBe(204);
  });

  it("answers identically for unknown e-mail and wrong code (no account enumeration)", async () => {
    const { codes, use } = await setup();
    const list = await codes();
    const unknown = await use("nobody@example.com", list[0] as string);
    const wrong = await use("r@example.com", "AAAAA-AAAAA");
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    const a = (await unknown.json()) as Record<string, unknown>;
    const b = (await wrong.json()) as Record<string, unknown>;
    delete a["requestId"];
    delete b["requestId"];
    expect(a).toEqual(b);
  });

  it("rate limits guessing per address and e-mail", async () => {
    const { use } = await setup();
    const results: number[] = [];
    for (let i = 0; i < 7; i++)
      results.push(
        (await use("r@example.com", `AAAAA-AAAA${i}`, NEW_PASSWORD, "192.0.2.99")).status,
      );
    expect(results.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(results.slice(5).every((s) => s === 429)).toBe(true);
  });

  it("rejects weak new passwords before touching the code", async () => {
    const { codes, use, app, userId } = await setup();
    const list = await codes();
    expect((await use("r@example.com", list[0] as string, "short")).status).toBe(422);
    expect(
      (await app.db.select().from(session).where(eq(session.userId, userId))).length,
    ).toBeGreaterThan(0);
    expect((await use("r@example.com", list[0] as string)).status).toBe(204); // still unused
  });
});
