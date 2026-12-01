import Link from "next/link";
import { redirect } from "next/navigation";
import { recommend } from "@/server/learning";
import { getServices } from "@/server/container";
import { requireUser } from "@/server/page-session";

export const dynamic = "force-dynamic";

const TEACHER_NAME = { baka: "Baka", milo: "Milo", arthur: "Arthur", viktor: "Viktor" } as const;

export default async function TodayPage() {
  const { user, profile } = await requireUser();
  if (!profile) redirect("/login");
  if (!profile.onboardingCompleted) redirect("/onboarding");
  const rec = await recommend(getServices(), user.id);
  const a = rec.activity;
  return (
    <>
      <h1>Today</h1>
      <section className="card" aria-labelledby="next-title">
        <h2 id="next-title">Your next step</h2>
        {a.type === "lesson" && (
          <>
            <p>
              <strong>{a.title}</strong> - about {a.estMinutes} minutes
            </p>
            <p>
              <Link className="btn btn-primary" href={`/learn/lesson/${a.lessonId}`}>
                Start lesson
              </Link>
            </p>
          </>
        )}
        {a.type === "practice" && (
          <>
            <p>
              <strong>Practise: {a.errorType.replace(/_/g, " ")}</strong> - about {a.estMinutes}{" "}
              minutes
            </p>
            <p>
              <Link className="btn btn-primary" href="/mistakes">
                Open mistake notebook
              </Link>
            </p>
          </>
        )}
        {a.type === "level_complete" && (
          <p>
            <strong>You finished every lesson available at this level.</strong> More content is
            coming.
          </p>
        )}
        {a.type === "none" && <p>No lessons are available yet.</p>}
        <p className="why">Why: {rec.reasons.join(" ")}</p>
        {rec.alternatives.map((alt) =>
          alt.type === "lesson" ? (
            <p key={alt.lessonId}>
              Or: <Link href={`/learn/lesson/${alt.lessonId}`}>{alt.title}</Link>
            </p>
          ) : null,
        )}
      </section>
      <section className="card" aria-labelledby="welcome">
        <h2 id="welcome">Welcome, {profile.displayName}</h2>
        <p>
          Your teacher is <strong>{TEACHER_NAME[profile.defaultTeacher]}</strong>, spelling is{" "}
          {profile.englishVariant === "en-GB" ? "British" : "American"}, and your time zone is{" "}
          {profile.timezone}.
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
