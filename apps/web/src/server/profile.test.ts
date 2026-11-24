import { describe, expect, it } from "vitest";
import type { Profile } from "@baka/contracts";
import {
  createOnboardingCompleteRoutes,
  createOnboardingRoutes,
  createProfileRoutes,
} from "./routes/profile";
import { createTestApp, makeRequest, signUp } from "./testing/test-app";

async function setup() {
  const app = await createTestApp();
  const { cookie } = await signUp(app, { email: "p@example.com", name: "Pat" });
  const profile = createProfileRoutes(app);
  const get = async () =>
    (
      (await (
        await profile.GET(makeRequest(app, "GET", "/api/v1/profile", { cookie }))
      ).json()) as { data: Profile }
    ).data;
  const patch = (json: unknown, o: { origin?: string | null } = {}) =>
    profile.PATCH(makeRequest(app, "PATCH", "/api/v1/profile", { cookie, json, ...o }));
  return { app, cookie, profile, get, patch };
}

describe("profile and settings (TC-013)", () => {
  it("returns PRD defaults and applies valid changes with a version bump", async () => {
    const { get, patch } = await setup();
    const p = await get();
    expect(p).toMatchObject({
      timezone: "UTC",
      reminderLeadMin: 15,
      graceMin: 10,
      minCompletionPct: 70,
      version: 1,
    });
    const res = await patch({
      version: 1,
      timezone: "Europe/Paris",
      englishVariant: "en-US",
      defaultTeacher: "milo",
      graceMin: 5,
    });
    expect(res.status).toBe(200);
    expect(await get()).toMatchObject({
      timezone: "Europe/Paris",
      englishVariant: "en-US",
      defaultTeacher: "milo",
      graceMin: 5,
      version: 2,
    });
  });

  it("detects stale versions (optimistic concurrency)", async () => {
    const { patch, get } = await setup();
    expect((await patch({ version: 1, humourLevel: 3 })).status).toBe(200);
    const stale = await patch({ version: 1, humourLevel: 0 });
    expect(stale.status).toBe(409);
    expect(((await stale.json()) as { code: string }).code).toBe("CONFLICT_VERSION");
    expect((await get()).humourLevel).toBe(3);
  });

  it("rejects invalid zones, out-of-range rules, unknown keys and missing versions with problem+json", async () => {
    const { patch } = await setup();
    for (const bad of [
      { version: 1, timezone: "Mars/Olympus" },
      { version: 1, graceMin: 31 },
      { version: 1, minCompletionPct: 10 },
      { version: 1, userId: "someone-else" },
      { humourLevel: 1 },
    ]) {
      const res = await patch(bad);
      expect(res.status).toBe(422);
      expect(res.headers.get("content-type")).toContain("application/problem+json");
      expect(((await res.json()) as { code: string }).code).toBe("VALIDATION_FAILED");
    }
  });

  it("refuses cross-origin or origin-less mutations and unauthenticated calls", async () => {
    const { app, patch, profile } = await setup();
    expect(
      (await patch({ version: 1, humourLevel: 1 }, { origin: "https://evil.example" })).status,
    ).toBe(403);
    expect((await patch({ version: 1, humourLevel: 1 }, { origin: null })).status).toBe(403);
    expect((await profile.GET(makeRequest(app, "GET", "/api/v1/profile"))).status).toBe(401);
  });
});

describe("onboarding (TC-014)", () => {
  it("cannot complete without the privacy acknowledgement, resumes at the saved step, then completes", async () => {
    const app = await createTestApp();
    const { cookie } = await signUp(app, { email: "o@example.com", name: "Olga" });
    const onboarding = createOnboardingRoutes(app);
    const complete = createOnboardingCompleteRoutes(app);

    const blocked = await complete.POST(
      makeRequest(app, "POST", "/api/v1/onboarding/complete", { cookie }),
    );
    expect(blocked.status).toBe(422);

    const saved = await onboarding.PUT(
      makeRequest(app, "PUT", "/api/v1/onboarding", { cookie, json: { step: 2 } }),
    );
    expect(saved.status).toBe(200);
    const resumed = (await (
      await onboarding.GET(makeRequest(app, "GET", "/api/v1/onboarding", { cookie }))
    ).json()) as {
      data: { step: number; completed: boolean };
    };
    expect(resumed.data).toMatchObject({ step: 2, completed: false });

    await onboarding.PUT(
      makeRequest(app, "PUT", "/api/v1/onboarding", {
        cookie,
        json: { privacyAcknowledged: true, step: 3 },
      }),
    );
    const done = await complete.POST(
      makeRequest(app, "POST", "/api/v1/onboarding/complete", { cookie }),
    );
    expect(done.status).toBe(200);
    const final = (await (
      await onboarding.GET(makeRequest(app, "GET", "/api/v1/onboarding", { cookie }))
    ).json()) as {
      data: { completed: boolean; step: number };
    };
    expect(final.data).toMatchObject({ completed: true, step: 4 });
  });

  it("rejects unknown onboarding fields", async () => {
    const app = await createTestApp();
    const { cookie } = await signUp(app, { email: "o2@example.com", name: "O2" });
    const res = await createOnboardingRoutes(app).PUT(
      makeRequest(app, "PUT", "/api/v1/onboarding", { cookie, json: { step: 1, userId: "x" } }),
    );
    expect(res.status).toBe(422);
  });
});
