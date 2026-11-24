import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/client/onboarding-wizard";
import { requireUser } from "@/server/page-session";

export const metadata = { title: "Set up" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const { profile } = await requireUser();
  if (!profile) redirect("/login");
  if (profile.onboardingCompleted) redirect("/");
  return <OnboardingWizard initial={profile} />;
}
