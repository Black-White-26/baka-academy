"use client";

import Link from "next/link";
import { useState } from "react";
import type { Exercise, Lesson } from "@baka/contracts";
import { gradeExercise, type GradeResult } from "@baka/domain";
import { api } from "./api";
import { ExerciseView } from "./exercise-view";

interface Props {
  lesson: Lesson;
  startBlock: number;
}

type Outcome = { grade: GradeResult; saved: "saving" | "saved" | "failed" };

export function LessonPlayer({ lesson, startBlock }: Props) {
  const total = lesson.blocks.length;
  const [index, setIndex] = useState(Math.min(startBlock, total));
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const block = lesson.blocks[index];
  const exerciseOf = (id: string): Exercise | undefined =>
    lesson.exercises.find((e) => e.id === id);

  async function submit(exercise: Exercise, response: unknown) {
    // Grade locally for instant feedback (works offline); the server re-grades and stores the record.
    const grade = gradeExercise(exercise, response);
    setOutcomes((o) => ({ ...o, [exercise.id]: { grade, saved: "saving" } }));
    const r = await api("/api/v1/attempts", {
      method: "POST",
      json: {
        clientEventId: crypto.randomUUID(),
        exerciseId: exercise.id,
        lessonId: lesson.id,
        response,
      },
    });
    setOutcomes((o) => ({ ...o, [exercise.id]: { grade, saved: r.ok ? "saved" : "failed" } }));
  }

  async function goNext() {
    const next = index + 1;
    setIndex(next);
    void api(`/api/v1/lessons/${lesson.id}/progress`, {
      method: "PUT",
      json: { blocksDone: next },
    });
  }

  if (index >= total) {
    const results = lesson.exercises.map((e) => ({ e, o: outcomes[e.id] }));
    const done = results.filter((r) => r.o);
    const right = done.filter((r) => r.o?.grade.correct).length;
    const wrong = done.filter((r) => !r.o?.grade.correct);
    return (
      <section className="card" aria-labelledby="done-title">
        <h2 id="done-title">Lesson complete</h2>
        <p role="status">
          {done.length
            ? `You answered ${right} of ${done.length} exercises correctly this time.`
            : "You have finished this lesson."}
        </p>
        {wrong.length > 0 && (
          <>
            <p>
              These went into your <Link href="/mistakes">mistake notebook</Link>:
            </p>
            <ul>
              {wrong.map((r) => (
                <li key={r.e.id}>{r.e.explanation}</li>
              ))}
            </ul>
          </>
        )}
        {done.some((r) => r.o?.saved === "failed") && (
          <p role="alert" className="error">
            Some answers could not be saved (offline?). They are not in your history.
          </p>
        )}
        <p className="actions">
          <Link className="btn btn-primary" href="/">
            Back to Today
          </Link>
          <Link className="btn" href="/learn">
            All lessons
          </Link>
        </p>
      </section>
    );
  }
  if (!block) return null;

  const exercise = block.kind === "exercise" ? exerciseOf(block.exerciseId) : undefined;
  const outcome = exercise ? outcomes[exercise.id] : undefined;

  return (
    <section className="card" aria-labelledby="lesson-title">
      <p className="badge">
        Step {index + 1} of {total}
      </p>
      <progress value={index} max={total} aria-label="Lesson progress" />
      <h1 id="lesson-title">{lesson.title}</h1>

      {block.kind === "explain" && (
        <>
          <h2>{block.title}</h2>
          <p>{block.body}</p>
        </>
      )}
      {block.kind === "example" && (
        <ul>
          {block.items.map((it) => (
            <li key={it.text}>
              <strong>{it.text}</strong>
              {it.note ? ` - ${it.note}` : ""}
            </li>
          ))}
        </ul>
      )}
      {exercise && (
        <>
          <ExerciseView
            key={exercise.id}
            exercise={exercise}
            disabled={!!outcome}
            onSubmit={(r) => submit(exercise, r)}
          />
          {outcome && (
            <div role="status" className={outcome.grade.correct ? "feedback ok" : "feedback bad"}>
              <p>
                <strong>{outcome.grade.correct ? "Correct!" : "Not quite."}</strong>
              </p>
              {!outcome.grade.correct && (
                <p>
                  Answer: <strong>{outcome.grade.expected}</strong>
                </p>
              )}
              <p>{exercise.explanation}</p>
              {outcome.saved === "failed" && (
                <p className="error">This answer could not be saved.</p>
              )}
            </div>
          )}
        </>
      )}
      <div className="actions">
        {index > 0 && (
          <button className="btn" type="button" onClick={() => setIndex(index - 1)}>
            Back
          </button>
        )}
        {(block.kind !== "exercise" || outcome) && (
          <button className="btn btn-primary" type="button" onClick={goNext}>
            {index + 1 === total ? "Finish" : "Next"}
          </button>
        )}
      </div>
    </section>
  );
}
