import Link from "next/link";
import { getMistakes } from "@/server/learning";
import { getServices } from "@/server/container";
import { requireUser } from "@/server/page-session";

export const metadata = { title: "Mistake notebook" };
export const dynamic = "force-dynamic";

export default async function MistakesPage() {
  const { user } = await requireUser();
  const mistakes = await getMistakes(getServices(), user.id);
  const open = mistakes.filter((m) => !m.resolved);
  const resolved = mistakes.filter((m) => m.resolved);
  const render = (m: (typeof mistakes)[number]) => (
    <li key={m.exerciseId} className="card">
      <p className="badge">
        {m.errorType.replace(/_/g, " ")} - missed {m.wrongCount} time{m.wrongCount === 1 ? "" : "s"}
      </p>
      <p>
        <strong>{m.prompt}</strong>
      </p>
      <p>
        Correct answer: <strong>{m.correction}</strong>
      </p>
      <p>{m.explanation}</p>
      <p>
        <Link href={`/learn/lesson/${m.lessonId}`}>Review in &ldquo;{m.lessonTitle}&rdquo;</Link>
      </p>
    </li>
  );
  return (
    <>
      <h1>Mistake notebook</h1>
      {mistakes.length === 0 && (
        <p className="card">
          No mistakes yet. Wrong answers in lessons are collected here with the correct answer and
          an explanation.
        </p>
      )}
      {open.length > 0 && (
        <>
          <h2>To review ({open.length})</h2>
          <ul className="plain">{open.map(render)}</ul>
        </>
      )}
      {resolved.length > 0 && (
        <>
          <h2>Resolved ({resolved.length})</h2>
          <p>Answered correctly twice in a row.</p>
          <ul className="plain">{resolved.map(render)}</ul>
        </>
      )}
    </>
  );
}
