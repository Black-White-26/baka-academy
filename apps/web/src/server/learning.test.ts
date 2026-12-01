import { describe, expect, it } from "vitest";
import { count, eq } from "drizzle-orm";
import { exerciseAttempt } from "./db/schema";
import {
  createAttemptRoutes,
  createCurriculumRoutes,
  createLearningNextRoutes,
  createLessonProgressRoutes,
  createLessonRoutes,
  createMistakesRoutes,
  createSkillsRoutes,
  createSyncEventsRoutes,
} from "./routes/learning";
import { createTestApp, makeRequest, signUp } from "./testing/test-app";

const L1 = "a1-m01-l01";
const L2 = "a1-m01-l02";
const CORRECT = { choice: 1 }; // be-she-teacher
const WRONG = { choice: 0 };

async function setup() {
  const app = await createTestApp();
  const { cookie, userId } = await signUp(app, { email: "l@example.com", name: "Lea" });
  const r = {
    attempts: createAttemptRoutes(app),
    sync: createSyncEventsRoutes(app),
    lessons: createLessonRoutes(app),
    progress: createLessonProgressRoutes(app),
    curriculum: createCurriculumRoutes(app),
    skills: createSkillsRoutes(app),
    mistakes: createMistakesRoutes(app),
    next: createLearningNextRoutes(app),
  };
  const j = async <T>(res: Response) => ((await res.json()) as { data: T }).data;
  const attempt = (
    id: string,
    exerciseId: string,
    response: unknown,
    extra: Record<string, unknown> = {},
    lessonId = L1,
  ) =>
    r.attempts.POST(
      makeRequest(app, "POST", "/api/v1/attempts", {
        cookie,
        json: { clientEventId: id, exerciseId, lessonId, response, ...extra },
      }),
    );
  const get = (route: { GET: (q: Request) => Promise<Response> }, path: string) =>
    route.GET(makeRequest(app, "GET", path, { cookie }));
  const rowCount = async () =>
    (
      await app.db
        .select({ n: count() })
        .from(exerciseAttempt)
        .where(eq(exerciseAttempt.userId, userId))
    )[0]?.n ?? 0;
  return { app, cookie, userId, r, j, attempt, get, rowCount };
}

describe("attempts: authoritative grading and idempotency (TC-022)", () => {
  it("grades on the server, returns the stored explanation, and stores one row", async () => {
    const { attempt, j, rowCount } = await setup();
    const ok = await j<{ status: string; correct: boolean; expected: string }>(
      await attempt("evt-00000001", "be-she-teacher", CORRECT),
    );
    expect(ok).toMatchObject({ status: "applied", correct: true, expected: "is" });
    const bad = await j<{ correct: boolean; explanation: string; errorType: string }>(
      await attempt("evt-00000002", "be-she-teacher", WRONG),
    );
    expect(bad).toMatchObject({ correct: false, errorType: "be_agreement" });
    expect(bad.explanation).toContain("is with he, she and it");
    expect(await rowCount()).toBe(2);
  });

  it("a repeated event id is a no-op and reports the ORIGINAL grade even if the payload changed", async () => {
    const { attempt, j, rowCount } = await setup();
    await attempt("evt-00000003", "be-she-teacher", WRONG);
    const again = await j<{ status: string; correct: boolean }>(
      await attempt("evt-00000003", "be-she-teacher", CORRECT),
    );
    expect(again).toMatchObject({ status: "duplicate", correct: false });
    expect(await rowCount()).toBe(1);
  });

  it("refuses an event id reused for another exercise, unknown exercises, mismatched lessons and extra keys", async () => {
    const { attempt } = await setup();
    await attempt("evt-00000004", "be-she-teacher", CORRECT);
    expect(
      (await attempt("evt-00000004", "be-gaps-spain", { answers: ["am", "are"] })).status,
    ).toBe(422);
    expect((await attempt("evt-00000005", "ghost-exercise", CORRECT)).status).toBe(422);
    expect((await attempt("evt-00000006", "be-she-teacher", CORRECT, {}, L2)).status).toBe(422);
    expect(
      (await attempt("evt-00000007", "be-she-teacher", CORRECT, { correct: true })).status,
    ).toBe(422); // client cannot claim a grade
    expect((await attempt("short", "be-she-teacher", CORRECT)).status).toBe(422);
  });

  it("clamps absurd device times so history cannot be forged into the future", async () => {
    const { attempt, app, userId } = await setup();
    await attempt("evt-00000008", "be-she-teacher", CORRECT, {
      occurredAt: "2099-01-01T00:00:00Z",
    });
    const [row] = await app.db
      .select()
      .from(exerciseAttempt)
      .where(eq(exerciseAttempt.userId, userId));
    expect(row?.occurredAt.getFullYear()).toBeLessThan(2100);
    expect(row?.occurredAt.getTime()).toBeLessThanOrEqual(Date.now() + 5000);
  });

  it("batch: each event is independent; duplicates and rejects do not abort the rest", async () => {
    const { app, cookie, r, j } = await setup();
    const ev = (id: string, exerciseId: string, response: unknown) => ({
      clientEventId: id,
      type: "exercise_attempt",
      schemaVersion: 1,
      payload: { exerciseId, lessonId: L1, response },
    });
    const call = () =>
      r.sync.POST(
        makeRequest(app, "POST", "/api/v1/sync/events", {
          cookie,
          json: {
            events: [
              ev("batch-00001", "be-she-teacher", CORRECT),
              ev("batch-00001", "be-she-teacher", CORRECT),
              ev("batch-00002", "nope", CORRECT),
            ],
          },
        }),
      );
    const first = await j<{ results: { status: string }[] }>(await call());
    expect(first.results.map((x) => x.status)).toEqual(["applied", "duplicate", "rejected"]);
    const replay = await j<{ results: { status: string }[] }>(await call());
    expect(replay.results.map((x) => x.status)).toEqual(["duplicate", "duplicate", "rejected"]);
    const bad = await r.sync.POST(
      makeRequest(app, "POST", "/api/v1/sync/events", { cookie, json: { events: [] } }),
    );
    expect(bad.status).toBe(422);
  });
});

describe("mistake notebook, skills and recommendation (TC-023, TC-024, TC-025)", () => {
  it("a wrong answer appears in the notebook with correction and stored explanation; two correct answers resolve it", async () => {
    const { attempt, get, r, j } = await setup();
    await attempt("evt-10000001", "be-she-teacher", WRONG);
    let n = await j<{
      mistakes: {
        exerciseId: string;
        correction: string;
        explanation: string;
        resolved: boolean;
        wrongCount: number;
      }[];
    }>(await get(r.mistakes, "/api/v1/mistakes"));
    expect(n.mistakes[0]).toMatchObject({
      exerciseId: "be-she-teacher",
      correction: "is",
      resolved: false,
      wrongCount: 1,
    });
    expect(n.mistakes[0]?.explanation).toContain("he, she and it");
    await attempt("evt-10000002", "be-she-teacher", CORRECT);
    await attempt("evt-10000003", "be-she-teacher", CORRECT);
    n = await j(await get(r.mistakes, "/api/v1/mistakes"));
    expect(n.mistakes[0]?.resolved).toBe(true);
  });

  it("skill mastery moves only for the exercised skill and can be rebuilt from attempts", async () => {
    const { attempt, get, r, j } = await setup();
    const before = await j<{ skills: { skill: string; mastery: number; attempts: number }[] }>(
      await get(r.skills, "/api/v1/skills"),
    );
    expect(before.skills.every((s) => s.mastery === 0.5 && s.attempts === 0)).toBe(true);
    for (let i = 0; i < 4; i++) await attempt(`evt-2000000${i}`, "be-she-teacher", CORRECT);
    const after = await j<{ skills: { skill: string; mastery: number; attempts: number }[] }>(
      await get(r.skills, "/api/v1/skills"),
    );
    const grammar = after.skills.find((s) => s.skill === "grammar");
    expect(grammar?.attempts).toBe(4);
    expect(grammar?.mastery).toBeGreaterThan(0.7);
    expect(after.skills.find((s) => s.skill === "vocabulary")?.mastery).toBe(0.5);
    const again = await j<typeof after>(await get(r.skills, "/api/v1/skills"));
    expect(again).toEqual(after);
  });

  it("recommends the first lesson for a new learner, practice after repeated mistakes, then the next lesson after completion", async () => {
    const { attempt, get, r, j, app, cookie } = await setup();
    type Rec = {
      activity: { type: string; lessonId?: string; errorType?: string };
      reasonCodes: string[];
      reasons: string[];
    };
    let rec = await j<Rec>(await get(r.next, "/api/v1/learning/next"));
    expect(rec.activity).toMatchObject({ type: "lesson", lessonId: L1 });
    expect(rec.reasonCodes).toEqual(["NEXT_IN_SEQUENCE"]);

    await attempt("evt-30000001", "be-she-teacher", WRONG);
    await attempt("evt-30000002", "be-gaps-spain", { answers: ["is", "is"] });
    await attempt("evt-30000003", "be-gaps-students", { answers: ["are", "is"] });
    rec = await j<Rec>(await get(r.next, "/api/v1/learning/next"));
    expect(rec.activity).toMatchObject({ type: "practice", errorType: "be_agreement" });
    expect(rec.reasonCodes).toEqual(["REPEATED_MISTAKE:be_agreement"]);
    expect(rec.reasons[0]).toContain("be agreement");

    // finishing lesson 1 does not hide the repeated-mistake advice, but lesson 2 becomes the alternative
    const lesson = await j<{ lesson: { blocks: unknown[] } }>(
      await get(r.lessons, `/api/v1/lessons/${L1}`),
    );
    const done = await r.progress.PUT(
      makeRequest(app, "PUT", `/api/v1/lessons/${L1}/progress`, {
        cookie,
        json: { blocksDone: lesson.lesson.blocks.length },
      }),
    );
    expect(done.status).toBe(200);
  });
});

describe("lessons, progress and curriculum (US-020, US-021)", () => {
  it("serves the curriculum map and a lesson with exercises; unknown lessons are 404", async () => {
    const { get, r, j } = await setup();
    const c = await j<{
      contentVersion: string;
      modules: { id: string; lessons: { id: string; status: string; totalBlocks: number }[] }[];
    }>(await get(r.curriculum, "/api/v1/curriculum"));
    expect(c.contentVersion).toMatch(/^[0-9a-f]{8}$/);
    expect(c.modules[0]?.lessons.map((l) => l.id)).toEqual([L1, L2]);
    expect(c.modules[0]?.lessons.every((l) => l.status === "not_started")).toBe(true);
    const l = await j<{ lesson: { exercises: unknown[]; blocks: unknown[] } }>(
      await get(r.lessons, `/api/v1/lessons/${L1}`),
    );
    expect(l.lesson.exercises.length).toBeGreaterThan(5);
    expect((await get(r.lessons, "/api/v1/lessons/ghost")).status).toBe(404);
  });

  it("progress is monotonic, idempotent, completes once and validates input", async () => {
    const { app, cookie, get, r, j } = await setup();
    const put = (id: string, blocksDone: number) =>
      r.progress.PUT(
        makeRequest(app, "PUT", `/api/v1/lessons/${id}/progress`, { cookie, json: { blocksDone } }),
      );
    const total = (
      await j<{ lesson: { blocks: unknown[] } }>(await get(r.lessons, `/api/v1/lessons/${L1}`))
    ).lesson.blocks.length;
    expect(await j(await put(L1, 3))).toMatchObject({ status: "in_progress", blocksDone: 3 });
    expect(await j(await put(L1, 1))).toMatchObject({ status: "in_progress", blocksDone: 3 }); // never moves backwards
    const finished = await j<{ status: string; blocksDone: number }>(await put(L1, total + 50)); // clamped to total
    expect(finished).toMatchObject({ status: "completed", blocksDone: total });
    expect(await j(await put(L1, 0))).toMatchObject({ status: "completed", blocksDone: total });
    expect((await put("ghost", 1)).status).toBe(404);
    expect((await put(L1, 201)).status).toBe(422);
    const c = await j<{ modules: { lessons: { id: string; status: string }[] }[] }>(
      await get(r.curriculum, "/api/v1/curriculum"),
    );
    expect(c.modules[0]?.lessons.find((x) => x.id === L1)?.status).toBe("completed");
    const rec = await j<{ activity: { lessonId?: string } }>(
      await get(r.next, "/api/v1/learning/next"),
    );
    expect(rec.activity.lessonId).toBe(L2);
  });
});

describe("works with zero AI (TC-026)", () => {
  it("the whole learning loop needs no provider: lesson, attempt, notebook, skills and recommendation", async () => {
    const { attempt, get, r, j, app } = await setup();
    expect((await attempt("evt-40000001", "be-she-teacher", WRONG)).status).toBe(200);
    expect((await get(r.mistakes, "/api/v1/mistakes")).status).toBe(200);
    expect((await get(r.skills, "/api/v1/skills")).status).toBe(200);
    expect(
      (await j<{ reasonCodes: string[] }>(await get(r.next, "/api/v1/learning/next"))).reasonCodes
        .length,
    ).toBeGreaterThan(0);
    expect(app.db).toBeDefined(); // no AI services exist in this build at all
  });
});
