import { and, eq } from "drizzle-orm";
import {
  PROFILE_DEFAULTS,
  type OnboardingState,
  type Profile,
  type ProfilePatch,
} from "@baka/contracts";
import type { Database } from "../db/client";
import { profile } from "../db/schema";

type Row = typeof profile.$inferSelect;

export function toProfile(r: Row): Profile {
  return {
    displayName: r.displayName,
    timezone: r.timezone,
    englishVariant: r.englishVariant as Profile["englishVariant"],
    uiLanguage: r.uiLanguage,
    goals: r.goals,
    weeklyAvailability: r.weeklyAvailability,
    defaultTeacher: r.defaultTeacher as Profile["defaultTeacher"],
    correctionIntensity: r.correctionIntensity,
    humourLevel: r.humourLevel,
    speakingSpeed: r.speakingSpeed,
    correctionTiming: r.correctionTiming as Profile["correctionTiming"],
    reminderLeadMin: r.reminderLeadMin,
    graceMin: r.graceMin,
    minCompletionPct: r.minCompletionPct,
    checkInRequired: r.checkInRequired,
    transcriptRetentionDays: r.transcriptRetentionDays,
    version: r.version,
    onboarding: r.onboarding,
    onboardingCompleted: r.onboardingCompletedAt !== null,
  };
}

/**
 * Owner-scoped repository: every query is constrained by `userId`, which is mandatory at construction.
 * Foreign or missing rows are indistinguishable (callers answer 404).
 */
export function profileRepo(db: Database, userId: string) {
  const own = eq(profile.userId, userId);
  return {
    async get(): Promise<Profile | null> {
      const [row] = await db.select().from(profile).where(own).limit(1);
      return row ? toProfile(row) : null;
    },

    async ensureDefault(displayName: string): Promise<void> {
      await db
        .insert(profile)
        .values({
          userId,
          ...PROFILE_DEFAULTS,
          displayName: displayName.trim().slice(0, 60) || PROFILE_DEFAULTS.displayName,
          goals: { focus: [] },
          weeklyAvailability: [],
          onboarding: { step: 0, privacyAcknowledged: false },
        })
        .onConflictDoNothing();
    },

    /** Optimistic concurrency: `conflict` when the supplied version is stale, `null` when no profile exists. */
    async update(patch: ProfilePatch): Promise<Profile | "conflict" | null> {
      const { version, ...fields } = patch;
      const rows = await db
        .update(profile)
        .set({ ...fields, version: version + 1, updatedAt: new Date() })
        .where(and(own, eq(profile.version, version)))
        .returning();
      if (rows[0]) return toProfile(rows[0]);
      const exists = await db.select({ v: profile.version }).from(profile).where(own).limit(1);
      return exists.length ? "conflict" : null;
    },

    async setOnboarding(partial: {
      step?: number | undefined;
      privacyAcknowledged?: boolean | undefined;
    }): Promise<Profile | null> {
      const current = await this.get();
      if (!current) return null;
      const next: OnboardingState = {
        step: partial.step ?? current.onboarding.step,
        privacyAcknowledged: partial.privacyAcknowledged ?? current.onboarding.privacyAcknowledged,
      };
      const rows = await db
        .update(profile)
        .set({ onboarding: next, updatedAt: new Date() })
        .where(own)
        .returning();
      return rows[0] ? toProfile(rows[0]) : null;
    },

    /** Completion requires the privacy acknowledgement; returns `blocked` otherwise. */
    async completeOnboarding(): Promise<Profile | "blocked" | null> {
      const current = await this.get();
      if (!current) return null;
      if (!current.onboarding.privacyAcknowledged) return "blocked";
      const rows = await db
        .update(profile)
        .set({
          onboarding: { ...current.onboarding, step: 4 },
          onboardingCompletedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(own)
        .returning();
      return rows[0] ? toProfile(rows[0]) : null;
    },
  };
}
