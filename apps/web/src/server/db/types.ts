import type { Profile } from "@baka/contracts";

export type ProfileFieldsJson = Pick<Profile, "goals" | "weeklyAvailability">;
export type { OnboardingState } from "@baka/contracts";
