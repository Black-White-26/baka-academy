import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  unique,
  type AnyPgTable,
} from "drizzle-orm/pg-core";
import type { OnboardingState, ProfileFieldsJson } from "./types";

const ts = (name: string) => timestamp(name, { withTimezone: true });

/** Shared (non user-owned) table: records which content release was seeded (docs/04 section 5.2). */
export const contentRelease = pgTable("content_release", {
  version: text("version").primaryKey(),
  contentHash: text("content_hash").notNull(),
  appliedAt: ts("applied_at").notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Better Auth core tables. Property names are the library's model fields; keys of this
// module's exports must stay `user`, `session`, `account`, `verification`, `rateLimit`.
// IDs are text (the library's native format); docs/04 said uuid - see docs/sprint-1/README.md.
// ---------------------------------------------------------------------------
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: ts("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: ts("access_token_expires_at"),
    refreshTokenExpiresAt: ts("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/** Better Auth's database-backed limiter for /api/auth/* (US-012). */
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// ---------------------------------------------------------------------------
// Application tables (user-owned unless noted)
// ---------------------------------------------------------------------------
export const profile = pgTable("profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  timezone: text("timezone").notNull(),
  englishVariant: text("english_variant").notNull(),
  uiLanguage: text("ui_language").notNull(),
  goals: jsonb("goals").$type<ProfileFieldsJson["goals"]>().notNull(),
  weeklyAvailability: jsonb("weekly_availability")
    .$type<ProfileFieldsJson["weeklyAvailability"]>()
    .notNull(),
  defaultTeacher: text("default_teacher").notNull(),
  correctionIntensity: smallint("correction_intensity").notNull(),
  humourLevel: smallint("humour_level").notNull(),
  speakingSpeed: real("speaking_speed").notNull(),
  correctionTiming: text("correction_timing").notNull(),
  reminderLeadMin: integer("reminder_lead_min").notNull(),
  graceMin: integer("grace_min").notNull(),
  minCompletionPct: integer("min_completion_pct").notNull(),
  checkInRequired: boolean("check_in_required").notNull(),
  transcriptRetentionDays: integer("transcript_retention_days"),
  onboarding: jsonb("onboarding").$type<OnboardingState>().notNull(),
  onboardingCompletedAt: ts("onboarding_completed_at"),
  version: integer("version").notNull().default(1),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/** One-time recovery codes (US-017). Only a keyed hash is stored. */
export const recoveryCode = pgTable(
  "recovery_code",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    usedAt: ts("used_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("recovery_code_user_hash_idx").on(t.userId, t.codeHash)],
);

/** One graded answer. Events are idempotent: (user_id, client_event_id) is unique (US-023, ADR-008). */
export const exerciseAttempt = pgTable(
  "exercise_attempt",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    exerciseId: text("exercise_id").notNull(),
    lessonId: text("lesson_id").notNull(),
    /** Fingerprint of the content release the exercise came from. */
    contentVersion: text("content_version").notNull(),
    /** Denormalised from content so mastery can be rebuilt from attempts alone. */
    skill: text("skill").notNull(),
    level: text("level").notNull(),
    correct: boolean("correct").notNull(),
    score: real("score").notNull(),
    errorType: text("error_type"),
    response: jsonb("response").$type<unknown>().notNull(),
    timeMs: integer("time_ms"),
    clientEventId: text("client_event_id").notNull(),
    occurredAt: ts("occurred_at").notNull(),
    receivedAt: ts("received_at").notNull().defaultNow(),
  },
  (t) => [
    unique("exercise_attempt_user_event_uq").on(t.userId, t.clientEventId),
    index("exercise_attempt_user_time_idx").on(t.userId, t.occurredAt),
    index("exercise_attempt_user_exercise_idx").on(t.userId, t.exerciseId),
  ],
);

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    status: text("status").notNull(),
    blocksDone: integer("blocks_done").notNull(),
    contentVersion: text("content_version").notNull(),
    completedAt: ts("completed_at"),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] })],
);

/** Generic fixed-window limiter for sensitive API routes (US-012). Not user-owned (keyed by ip/email). */
export const appRateLimit = pgTable("app_rate_limit", {
  key: text("key").primaryKey(),
  windowStart: ts("window_start").notNull(),
  count: integer("count").notNull(),
});

/**
 * Registry of tables that carry a user_id. A unit test fails if a table with a `userId` column is
 * missing here, and isolation tests must cover each entry (docs/08-qa.md TC-011, TC-012).
 */
export const USER_OWNED_TABLES: Record<string, AnyPgTable> = {
  session,
  account,
  profile,
  recoveryCode,
  exerciseAttempt,
  lessonProgress,
};
