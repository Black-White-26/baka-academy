import Link from "next/link";
import { listCurriculum } from "@/server/learning";
import { getServices } from "@/server/container";
import { requireUser } from "@/server/page-session";

export const metadata = { title: "Learn" };
export const dynamic = "force-dynamic";

const STATUS_LABEL = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Completed",
} as const;

export default async function LearnPage() {
  const { user } = await requireUser();
  const curriculum = await listCurriculum(getServices(), user.id);
  return (
    <>
      <h1>Learn</h1>
      {curriculum.modules.map((m) => (
        <section key={m.id} className="card" aria-labelledby={`m-${m.id}`}>
          <p className="badge">{m.level}</p>
          <h2 id={`m-${m.id}`}>{m.title}</h2>
          <ul className="lessons">
            {m.lessons.map((l) => (
              <li key={l.id}>
                <Link href={`/learn/lesson/${l.id}`}>{l.title}</Link>
                <span className="meta">
                  {l.estMinutes} min - {STATUS_LABEL[l.status]}
                  {l.status === "in_progress" ? ` (${l.blocksDone}/${l.totalBlocks})` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {curriculum.modules.length === 0 && <p>No lessons are available yet.</p>}
    </>
  );
}
