import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { account } from "./db/schema";
import { createMeRoutes } from "./routes/profile";
import {
  authCall,
  cookiesFrom,
  createTestApp,
  makeRequest,
  signIn,
  signUp,
  TEST_PASSWORD,
} from "./testing/test-app";

describe("authentication lifecycle (TC-008)", () => {
  it("registers, is signed in, reads /me, signs out and is then rejected", async () => {
    const app = await createTestApp();
    const { cookie, userId, res } = await signUp(app, { email: "Ada@Example.com", name: "Ada" });
    expect(res.status).toBe(200);
    expect(cookie).toContain("session_token");

    const me = createMeRoutes(app);
    const ok = await me.GET(makeRequest(app, "GET", "/api/v1/me", { cookie }));
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as {
      data: { user: { id: string; email: string }; profile: { displayName: string } };
    };
    expect(body.data.user.id).toBe(userId);
    expect(body.data.user.email).toBe("ada@example.com");
    expect(body.data.profile.displayName).toBe("Ada"); // default profile created at registration

    const out = await authCall(app, "POST", "/sign-out", { cookie });
    expect(out.status).toBe(200);
    const after = await me.GET(makeRequest(app, "GET", "/api/v1/me", { cookie }));
    expect(after.status).toBe(401);
  });

  it("signs in with the right password and refuses a wrong one", async () => {
    const app = await createTestApp();
    await signUp(app, { email: "b@example.com", name: "B" });
    const good = await signIn(app, "b@example.com", TEST_PASSWORD);
    expect(good.status).toBe(200);
    expect(cookiesFrom(good)).toContain("session_token");
    const bad = await signIn(app, "b@example.com", "wrong password here");
    expect(bad.status).toBe(401);
  });

  it("rejects short passwords and stores only a hash", async () => {
    const app = await createTestApp();
    const weak = await signUp(app, { email: "c@example.com", name: "C", password: "short" });
    expect(weak.res.status).toBe(400);
    const { userId } = await signUp(app, { email: "d@example.com", name: "D" });
    const [row] = await app.db.select().from(account).where(eq(account.userId, userId));
    expect(row?.password).toBeTruthy();
    expect(row?.password).not.toContain(TEST_PASSWORD);
  });

  it("sets httpOnly, SameSite=Lax and Secure cookies on https deployments", async () => {
    const app = await createTestApp({ appUrl: "https://app.test", secureCookies: true });
    const { res } = await signUp(app, { email: "e@example.com", name: "E" });
    const raw = res.headers.getSetCookie().find((c) => c.includes("session_token")) ?? "";
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/SameSite=Lax/i);
    expect(raw).toMatch(/Secure/i);
  });
});

describe("registration lockdown (TC-016)", () => {
  it("allows the owner account, then refuses everyone else when registration is closed", async () => {
    const app = await createTestApp({ registrationEnabled: false });
    const owner = await signUp(app, { email: "owner@example.com", name: "Owner" });
    expect(owner.res.status).toBe(200);
    const stranger = await signUp(app, { email: "stranger@example.com", name: "Stranger" });
    expect(stranger.res.status).toBe(403);
  });
  it("allows further accounts while registration is open", async () => {
    const app = await createTestApp({ registrationEnabled: true });
    expect((await signUp(app, { email: "1@example.com", name: "One" })).res.status).toBe(200);
    expect((await signUp(app, { email: "2@example.com", name: "Two" })).res.status).toBe(200);
  });
});
