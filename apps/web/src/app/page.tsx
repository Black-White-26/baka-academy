import { redirect } from "next/navigation";
import { requireUser } from "@/server/page-session";

export const dynamic = "force-dynamic";

const TEACHER_NAME = { baka: "Baka", milo: "Milo", arthur: "Arthur", viktor: "Viktor" } as const;

export default async function TodayPage() {
  const { profile } = await requireUser();
  if (!profile) redirect("/login");
  if (!profile.onboardingCompleted) redirect("/onboarding");
  return (
    <>
      <h1>Today</h1>
      <section className="card" aria-labelledby="welcome">
        <h2 id="welcome">Welcome, {profile.displayName}</h2>
        <p>
          Your teacher is <strong>{TEACHER_NAME[profile.defaultTeacher]}</strong>, spelling is{" "}
          {profile.englishVariant === "en-GB" ? "British" : "American"}, and your time zone is{" "}
          {profile.timezone}.
        </p>
        <p>
          Lessons, the placement test and your class calendar arrive in the next sprints. Nothing
          here needs AI.
        </p>
        <p>
          <span className="badge" role="status">
            <span aria-hidden="true">●</span> Free mode - no AI needed
          </span>
        </p>
      </section>
    </>
  );
}
