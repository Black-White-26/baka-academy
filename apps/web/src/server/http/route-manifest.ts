/**
 * Every HTTP route the app exposes. A test compares this list with the files under src/app/api, so a new
 * route cannot ship unclassified; every `user` route must be attacked by the isolation suite (US-014).
 */
export type RouteAccess = "public" | "user" | "internal";

export interface RouteEntry {
  path: string;
  methods: readonly string[];
  access: RouteAccess;
  note?: string;
}

export const ROUTE_MANIFEST: readonly RouteEntry[] = [
  {
    path: "/api/auth/[...all]",
    methods: ["GET", "POST"],
    access: "public",
    note: "Better Auth; rate limited in DB",
  },
  { path: "/api/v1/health", methods: ["GET"], access: "public", note: "minimal info only" },
  {
    path: "/api/internal/tick",
    methods: ["POST"],
    access: "internal",
    note: "HMAC-signed scheduler",
  },
  { path: "/api/v1/me", methods: ["GET"], access: "user" },
  { path: "/api/v1/profile", methods: ["GET", "PATCH"], access: "user" },
  { path: "/api/v1/onboarding", methods: ["GET", "PUT"], access: "user" },
  { path: "/api/v1/onboarding/complete", methods: ["POST"], access: "user" },
  { path: "/api/v1/curriculum", methods: ["GET"], access: "user" },
  { path: "/api/v1/lessons/[id]", methods: ["GET"], access: "user" },
  { path: "/api/v1/lessons/[id]/progress", methods: ["PUT"], access: "user" },
  { path: "/api/v1/attempts", methods: ["POST"], access: "user" },
  { path: "/api/v1/sync/events", methods: ["POST"], access: "user" },
  { path: "/api/v1/learning/next", methods: ["GET"], access: "user" },
  { path: "/api/v1/skills", methods: ["GET"], access: "user" },
  { path: "/api/v1/mistakes", methods: ["GET"], access: "user" },
  { path: "/api/v1/account/recovery-codes", methods: ["POST"], access: "user" },
  {
    path: "/api/v1/account/recovery",
    methods: ["POST"],
    access: "public",
    note: "rate limited; generic failure",
  },
];
