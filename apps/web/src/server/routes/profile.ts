import { onboardingPutSchema, profilePatchSchema } from "@baka/contracts";
import { jsonResponse, problemResponse } from "../request";
import { profileRepo } from "../repos/profile-repo";
import { getUserBasics } from "../repos/user-repo";
import { readJson, withAuth } from "../http/with-auth";
import type { Services } from "../services";

export function createMeRoutes(s: Services) {
  return {
    GET: withAuth(s, async ({ userId, requestId }) => {
      const [user, profile] = await Promise.all([
        getUserBasics(s.db, userId),
        profileRepo(s.db, userId).get(),
      ]);
      if (!user) return problemResponse({ status: 404, code: "NOT_FOUND", requestId });
      return jsonResponse({ user, profile }, requestId);
    }),
  };
}

export function createProfileRoutes(s: Services) {
  return {
    GET: withAuth(s, async ({ userId, requestId }) => {
      const profile = await profileRepo(s.db, userId).get();
      if (!profile) return problemResponse({ status: 404, code: "NOT_FOUND", requestId });
      return jsonResponse(profile, requestId);
    }),
    PATCH: withAuth(s, async ({ userId, requestId, request }) => {
      const body = await readJson(request, profilePatchSchema, requestId);
      if (!body.ok) return body.response;
      const result = await profileRepo(s.db, userId).update(body.data);
      if (result === null) return problemResponse({ status: 404, code: "NOT_FOUND", requestId });
      if (result === "conflict") {
        return problemResponse({
          status: 409,
          code: "CONFLICT_VERSION",
          requestId,
          detail: "Profile changed; reload and retry.",
        });
      }
      return jsonResponse(result, requestId);
    }),
  };
}

export function createOnboardingRoutes(s: Services) {
  return {
    GET: withAuth(s, async ({ userId, requestId }) => {
      const profile = await profileRepo(s.db, userId).get();
      if (!profile) return problemResponse({ status: 404, code: "NOT_FOUND", requestId });
      return jsonResponse(
        { ...profile.onboarding, completed: profile.onboardingCompleted },
        requestId,
      );
    }),
    PUT: withAuth(s, async ({ userId, requestId, request }) => {
      const body = await readJson(request, onboardingPutSchema, requestId);
      if (!body.ok) return body.response;
      const updated = await profileRepo(s.db, userId).setOnboarding(body.data);
      if (!updated) return problemResponse({ status: 404, code: "NOT_FOUND", requestId });
      return jsonResponse(
        { ...updated.onboarding, completed: updated.onboardingCompleted },
        requestId,
      );
    }),
  };
}

export function createOnboardingCompleteRoutes(s: Services) {
  return {
    POST: withAuth(s, async ({ userId, requestId }) => {
      const result = await profileRepo(s.db, userId).completeOnboarding();
      if (result === null) return problemResponse({ status: 404, code: "NOT_FOUND", requestId });
      if (result === "blocked") {
        return problemResponse({
          status: 422,
          code: "STATE_INVALID",
          requestId,
          detail: "Acknowledge the privacy notice first.",
        });
      }
      return jsonResponse({ completed: true }, requestId);
    }),
  };
}
