import {
  attemptRequestSchema,
  lessonProgressPutSchema,
  syncEventsRequestSchema,
  type AttemptResult,
} from "@baka/contracts";
import { jsonResponse, problemResponse } from "./../request";
import { readJson, withAuth } from "../http/with-auth";
import {
  advanceProgress,
  getLesson,
  getMistakes,
  getSkills,
  listCurriculum,
  recommend,
  recordAttempt,
} from "../learning";
import type { Services } from "../services";

const lessonIdFromUrl = (request: Request): string | null => {
  const parts = new URL(request.url).pathname.split("/").filter(Boolean); // api v1 lessons <id> [progress]
  const i = parts.indexOf("lessons");
  const id = i >= 0 ? parts[i + 1] : undefined;
  return id && /^[a-z0-9][a-z0-9-]*$/.test(id) ? id : null;
};

export function createCurriculumRoutes(s: Services) {
  return {
    GET: withAuth(s, async ({ userId, requestId }) =>
      jsonResponse(await listCurriculum(s, userId), requestId),
    ),
  };
}

export function createLessonRoutes(s: Services) {
  return {
    GET: withAuth(s, async ({ userId, requestId, request }) => {
      const id = lessonIdFromUrl(request);
      const data = id ? await getLesson(s, userId, id) : null;
      return data
        ? jsonResponse(data, requestId)
        : problemResponse({ status: 404, code: "NOT_FOUND", requestId });
    }),
  };
}

export function createLessonProgressRoutes(s: Services) {
  return {
    PUT: withAuth(s, async ({ userId, requestId, request }) => {
      const id = lessonIdFromUrl(request);
      const body = await readJson(request, lessonProgressPutSchema, requestId);
      if (!body.ok) return body.response;
      const data = id ? await advanceProgress(s, userId, id, body.data.blocksDone) : null;
      return data
        ? jsonResponse(data, requestId)
        : problemResponse({ status: 404, code: "NOT_FOUND", requestId });
    }),
  };
}

export function createAttemptRoutes(s: Services) {
  return {
    POST: withAuth(s, async ({ userId, requestId, request }) => {
      const body = await readJson(request, attemptRequestSchema, requestId);
      if (!body.ok) return body.response;
      const result = await recordAttempt(s, userId, body.data);
      if (result.status === "rejected") {
        return problemResponse({
          status: 422,
          code: "SYNC_REJECTED",
          requestId,
          detail: result.reason ?? "rejected",
        });
      }
      return jsonResponse(result, requestId);
    }),
  };
}

/** Canonical batch endpoint (offline replay in Sprint 8 uses it). Each event is processed independently. */
export function createSyncEventsRoutes(s: Services) {
  return {
    POST: withAuth(s, async ({ userId, requestId, request }) => {
      const body = await readJson(request, syncEventsRequestSchema, requestId);
      if (!body.ok) return body.response;
      const results: AttemptResult[] = [];
      for (const ev of body.data.events) {
        results.push(
          await recordAttempt(s, userId, {
            clientEventId: ev.clientEventId,
            exerciseId: ev.payload.exerciseId,
            lessonId: ev.payload.lessonId,
            response: ev.payload.response,
            ...(ev.payload.timeMs !== undefined ? { timeMs: ev.payload.timeMs } : {}),
            ...(ev.occurredAt !== undefined ? { occurredAt: ev.occurredAt } : {}),
          }),
        );
      }
      return jsonResponse({ results }, requestId);
    }),
  };
}

export function createLearningNextRoutes(s: Services) {
  return {
    GET: withAuth(s, async ({ userId, requestId }) =>
      jsonResponse(await recommend(s, userId), requestId),
    ),
  };
}

export function createSkillsRoutes(s: Services) {
  return {
    GET: withAuth(s, async ({ userId, requestId }) =>
      jsonResponse({ skills: await getSkills(s, userId) }, requestId),
    ),
  };
}

export function createMistakesRoutes(s: Services) {
  return {
    GET: withAuth(s, async ({ userId, requestId }) =>
      jsonResponse({ mistakes: await getMistakes(s, userId) }, requestId),
    ),
  };
}
