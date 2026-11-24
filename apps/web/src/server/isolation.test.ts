import { beforeAll, describe, expect, it } from "vitest";
import { getTableColumns, getTableName, is } from "drizzle-orm";
import { PgTable, type AnyPgTable } from "drizzle-orm/pg-core";
import type { Profile } from "@baka/contracts";
import * as schema from "./db/schema";
import { USER_OWNED_TABLES } from "./db/schema";
import { ROUTE_MANIFEST } from "./http/route-manifest";
import { createRecoveryCodesRoutes, createRecoveryRoutes } from "./routes/account";
import {
  createMeRoutes,
  createOnboardingCompleteRoutes,
  createOnboardingRoutes,
  createProfileRoutes,
} from "./routes/profile";
import { createTestApp, makeRequest, signUp } from "./testing/test-app";
import type { Services } from "./services";

type Handler = (r: Request) => Promise<Response>;
const handlerFor = (s: Services, key: string): Handler => {
  const map: Record<string, Handler> = {
    "GET /api/v1/me": createMeRoutes(s).GET,
    "GET /api/v1/profile": createProfileRoutes(s).GET,
    "PATCH /api/v1/profile": createProfileRoutes(s).PATCH,
    "GET /api/v1/onboarding": createOnboardingRoutes(s).GET,
    "PUT /api/v1/onboarding": createOnboardingRoutes(s).PUT,
    "POST /api/v1/onboarding/complete": createOnboardingCompleteRoutes(s).POST,
    "POST /api/v1/account/recovery-codes": createRecoveryCodesRoutes(s).POST,
  };
  const h = map[key];
  if (!h) throw new Error(`No handler registered for ${key}`);
  return h;
};

let app: Services;
let A: { cookie: string; userId: string };
let B: { cookie: string; userId: string };
const NAMES = { A: "Alice-Owner", B: "Bob-Attacker" };

const call = (cookie: string | undefined, method: string, path: string, json?: unknown) =>
  handlerFor(
    app,
    `${method} ${path}`,
  )(
    makeRequest(app, method, path, {
      ...(cookie ? { cookie } : {}),
      ...(json !== undefined ? { json } : {}),
    }),
  );
const body = async <T>(res: Response) => ((await res.json()) as { data: T }).data;
const profileOf = async (u: { cookie: string }) =>
  body<Profile>(await call(u.cookie, "GET", "/api/v1/profile"));

beforeAll(async () => {
  app = await createTestApp();
  const a = await signUp(app, { email: "alice@example.com", name: NAMES.A });
  const b = await signUp(app, { email: "bob@example.com", name: NAMES.B });
  A = { cookie: a.cookie, userId: a.userId };
  B = { cookie: b.cookie, userId: b.userId };
  // Give A distinctive state so leaks are detectable.
  await call(A.cookie, "PATCH", "/api/v1/profile", {
    version: 1,
    timezone: "Pacific/Auckland",
    humourLevel: 3,
    defaultTeacher: "viktor",
  });
  await call(A.cookie, "PUT", "/api/v1/onboarding", { step: 3, privacyAcknowledged: true });
});

/** One entry per user-owned route+method: user B attacks, user A's data must be unaffected (TC-011). */
const ATTACKS: Record<string, () => Promise<void>> = {
  "GET /api/v1/me": async () => {
    const d = await body<{ user: { id: string }; profile: Profile }>(
      await call(B.cookie, "GET", "/api/v1/me"),
    );
    expect(d.user.id).toBe(B.userId);
    expect(d.profile.displayName).toBe(NAMES.B);
  },
  "GET /api/v1/profile": async () => {
    const p = await profileOf(B);
    expect(p.displayName).toBe(NAMES.B);
    expect(p.timezone).not.toBe("Pacific/Auckland");
  },
  "PATCH /api/v1/profile": async () => {
    const before = await profileOf(A);
    // B tries to smuggle A's id, then patches normally using A's version number.
    expect(
      (
        await call(B.cookie, "PATCH", "/api/v1/profile", {
          version: 1,
          userId: A.userId,
          humourLevel: 0,
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await call(B.cookie, "PATCH", "/api/v1/profile", {
          version: before.version,
          humourLevel: 0,
          defaultTeacher: "milo",
        })
      ).status,
    ).toBeLessThan(500);
    const after = await profileOf(A);
    expect(after).toEqual(before);
    expect(after.defaultTeacher).toBe("viktor");
  },
  "GET /api/v1/onboarding": async () => {
    const d = await body<{ step: number }>(await call(B.cookie, "GET", "/api/v1/onboarding"));
    expect(d.step).not.toBe(3);
  },
  "PUT /api/v1/onboarding": async () => {
    await call(B.cookie, "PUT", "/api/v1/onboarding", { step: 1, privacyAcknowledged: false });
    const a = await body<{ step: number; privacyAcknowledged: boolean }>(
      await call(A.cookie, "GET", "/api/v1/onboarding"),
    );
    expect(a).toMatchObject({ step: 3, privacyAcknowledged: true });
  },
  "POST /api/v1/onboarding/complete": async () => {
    await call(B.cookie, "PUT", "/api/v1/onboarding", { privacyAcknowledged: true });
    expect((await call(B.cookie, "POST", "/api/v1/onboarding/complete")).status).toBe(200);
    const a = await body<{ completed: boolean }>(await call(A.cookie, "GET", "/api/v1/onboarding"));
    expect(a.completed).toBe(false); // B completing did not complete A
  },
  "POST /api/v1/account/recovery-codes": async () => {
    const aCodes = (
      await body<{ codes: string[] }>(
        await call(A.cookie, "POST", "/api/v1/account/recovery-codes"),
      )
    ).codes;
    await call(B.cookie, "POST", "/api/v1/account/recovery-codes"); // B regenerating must not touch A's codes
    const recover = createRecoveryRoutes(app).POST;
    const attempt = (email: string, code: string) =>
      recover(
        makeRequest(app, "POST", "/api/v1/account/recovery", {
          json: { email, code, newPassword: "x".repeat(14) },
          origin: null,
          headers: { "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 200)}` },
        }),
      );
    // B's code cannot reset A, and A's code cannot reset B.
    const bCodes = (
      await body<{ codes: string[] }>(
        await call(B.cookie, "POST", "/api/v1/account/recovery-codes"),
      )
    ).codes;
    expect((await attempt("alice@example.com", bCodes[0] as string)).status).toBe(401);
    expect((await attempt("bob@example.com", aCodes[0] as string)).status).toBe(401);
    // A's code is still valid for A after B's regeneration (single-use is per owner).
    expect((await attempt("alice@example.com", aCodes[0] as string)).status).toBe(204);
  },
};

describe("cross-user isolation (TC-011)", () => {
  const userRoutes = ROUTE_MANIFEST.filter((r) => r.access === "user").flatMap((r) =>
    r.methods.map((m) => `${m} ${r.path}`),
  );

  for (const key of userRoutes) {
    it(`${key}: user B cannot read or change user A's data`, async () => {
      const attack = ATTACKS[key];
      expect(attack, `missing isolation attack for ${key}`).toBeTypeOf("function");
      await (attack as () => Promise<void>)();
    });

    it(`${key}: unauthenticated and forged sessions get 401`, async () => {
      expect(
        (
          await call(
            undefined,
            key.split(" ")[0] as string,
            key.split(" ")[1] as string,
            key.startsWith("PATCH") ? { version: 1 } : undefined,
          )
        ).status,
      ).toBe(401);
      const forged = A.cookie.replace(
        /(session_token=)(.)/,
        (_m, p: string, c: string) => `${p}${c === "x" ? "y" : "x"}`,
      );
      expect(
        (
          await call(
            forged,
            key.split(" ")[0] as string,
            key.split(" ")[1] as string,
            key.startsWith("PATCH") ? { version: 1 } : undefined,
          )
        ).status,
      ).toBe(401);
    });
  }

  it("fails CI when a user route has no attack (manifest and suite stay in sync) (TC-012)", () => {
    expect(Object.keys(ATTACKS).sort()).toEqual([...userRoutes].sort());
  });
});

describe("user-owned table registry (TC-012)", () => {
  /** How each owned table is protected; adding a table forces a deliberate entry here. */
  const TABLE_COVERAGE: Record<string, string> = {
    session: "withAuth derives the user from the session; forged cookies rejected",
    account: "recovery reset updates only the e-mail's own account",
    profile: "profileRepo(userId) scoping; PATCH/GET/PUT attacks above",
    recoveryCode: "recoveryRepo(userId) scoping; recovery-codes attack above",
  };

  it("every table with a user_id column is registered as user-owned", () => {
    const withUserId = Object.values(schema as Record<string, unknown>)
      .filter((t): t is AnyPgTable => is(t, PgTable))
      .filter((t) => "userId" in getTableColumns(t))
      .map((t) => getTableName(t))
      .sort();
    const registered = Object.values(USER_OWNED_TABLES)
      .map((t) => getTableName(t))
      .sort();
    expect(registered).toEqual(withUserId);
  });

  it("every registered table has a documented isolation strategy", () => {
    expect(Object.keys(USER_OWNED_TABLES).sort()).toEqual(Object.keys(TABLE_COVERAGE).sort());
  });
});
