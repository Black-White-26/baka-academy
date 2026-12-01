"use client";

import { useState } from "react";
import type { Exercise } from "@baka/contracts";

/** Renders one exercise and reports the learner's response; grading happens in the parent. */
export function ExerciseView({
  exercise,
  disabled,
  onSubmit,
}: {
  exercise: Exercise;
  disabled: boolean;
  onSubmit: (response: unknown) => void;
}) {
  switch (exercise.type) {
    case "mcq":
      return <Mcq exercise={exercise} disabled={disabled} onSubmit={onSubmit} />;
    case "gap_fill":
      return <GapFill exercise={exercise} disabled={disabled} onSubmit={onSubmit} />;
    case "typed":
      return <Typed exercise={exercise} disabled={disabled} onSubmit={onSubmit} />;
    case "reorder":
      return <Reorder exercise={exercise} disabled={disabled} onSubmit={onSubmit} />;
  }
}

type P<T extends Exercise["type"]> = {
  exercise: Extract<Exercise, { type: T }>;
  disabled: boolean;
  onSubmit: (r: unknown) => void;
};

function Mcq({ exercise, disabled, onSubmit }: P<"mcq">) {
  const [choice, setChoice] = useState<number | null>(null);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (choice !== null) onSubmit({ choice });
      }}
    >
      <fieldset disabled={disabled}>
        <legend>{exercise.prompt}</legend>
        {exercise.options.map((o, i) => (
          <label key={o} className="check">
            <input
              type="radio"
              name={exercise.id}
              checked={choice === i}
              onChange={() => setChoice(i)}
            />{" "}
            {o}
          </label>
        ))}
      </fieldset>
      <button className="btn btn-primary" type="submit" disabled={disabled || choice === null}>
        Check
      </button>
    </form>
  );
}

function GapFill({ exercise, disabled, onSubmit }: P<"gap_fill">) {
  const parts = exercise.prompt.split("___");
  const [values, setValues] = useState<string[]>(() => exercise.answers.map(() => ""));
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ answers: values });
      }}
    >
      <p className="gaps" id={`${exercise.id}-prompt`}>
        {parts.map((text, i) => (
          <span key={i}>
            {text}
            {i < parts.length - 1 && (
              <input
                className="gap"
                aria-label={`Gap ${i + 1} of ${parts.length - 1}`}
                value={values[i] ?? ""}
                disabled={disabled}
                autoComplete="off"
                autoCapitalize="off"
                onChange={(e) => setValues(values.map((v, k) => (k === i ? e.target.value : v)))}
              />
            )}
          </span>
        ))}
      </p>
      <button
        className="btn btn-primary"
        type="submit"
        disabled={disabled || values.some((v) => !v.trim())}
      >
        Check
      </button>
    </form>
  );
}

function Typed({ exercise, disabled, onSubmit }: P<"typed">) {
  const [value, setValue] = useState("");
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ answer: value });
      }}
    >
      <label>
        {exercise.prompt}
        <input
          value={value}
          disabled={disabled}
          autoComplete="off"
          autoCapitalize="off"
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      <button className="btn btn-primary" type="submit" disabled={disabled || !value.trim()}>
        Check
      </button>
    </form>
  );
}

function Reorder({ exercise, disabled, onSubmit }: P<"reorder">) {
  const [picked, setPicked] = useState<number[]>([]); // indexes into exercise.tokens, in chosen order
  const remaining = exercise.tokens.map((t, i) => ({ t, i })).filter((x) => !picked.includes(x.i));
  return (
    <div className="form">
      <p>{exercise.prompt}</p>
      <p aria-live="polite" className="answer-line">
        {picked.length
          ? picked.map((i) => exercise.tokens[i]).join(" ")
          : "Tap the words in the right order."}
      </p>
      <div className="actions" role="group" aria-label="Available words">
        {remaining.map(({ t, i }) => (
          <button
            key={i}
            type="button"
            className="btn"
            disabled={disabled}
            onClick={() => setPicked([...picked, i])}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="actions">
        <button
          type="button"
          className="btn"
          disabled={disabled || !picked.length}
          onClick={() => setPicked(picked.slice(0, -1))}
        >
          Undo
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={disabled || picked.length !== exercise.tokens.length}
          onClick={() => onSubmit({ order: picked.map((i) => exercise.tokens[i]) })}
        >
          Check
        </button>
      </div>
    </div>
  );
}
