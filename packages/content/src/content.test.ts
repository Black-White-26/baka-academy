import { describe, expect, it } from "vitest";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gradeExercise, solutionResponse } from "@baka/domain";
import { DATA_DIR, formatIssues, loadContent } from "./load";
import { getContent } from "./bundle";
import { render } from "../scripts/build-bundle.mjs";

describe("curated content (TC-017)", () => {
  const content = loadContent();

  it("validates with no issues (an invalid file fails CI with file and path)", () => {
    expect(formatIssues(content.issues)).toBe("");
    expect(content.modules.length).toBeGreaterThan(0);
    expect(content.lessons.length).toBeGreaterThanOrEqual(2);
  });

  it("every exercise is solvable and its stored solution grades as correct", () => {
    for (const l of content.lessons) {
      for (const e of l.exercises) {
        const g = gradeExercise(e, solutionResponse(e));
        expect(g.correct, `${l.id}/${e.id}`).toBe(true);
      }
    }
  });

  it("every exercise has a stored explanation and an error type (no AI needed for feedback)", () => {
    for (const l of content.lessons)
      for (const e of l.exercises) {
        expect(e.explanation.length, e.id).toBeGreaterThan(5);
        expect(e.errorType, e.id).toMatch(/^[a-z0-9_]+$/);
      }
  });

  it("draft content is clearly marked until a human reviews it", () => {
    for (const l of content.lessons)
      if (l.source === "ai-draft") expect(l.reviewStatus).toBe("unreviewed");
  });
});

describe("content validation catches mistakes with readable locations", () => {
  const broken = (mutate: (lesson: Record<string, unknown>) => void) => {
    const dir = mkdtempSync(join(tmpdir(), "content-"));
    cpSync(DATA_DIR, dir, { recursive: true });
    const file = join(dir, "a1", "a1-m01-l01.json");
    const lesson = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    mutate(lesson);
    writeFileSync(file, JSON.stringify(lesson));
    return loadContent(dir)
      .issues.map((i) => `${i.file.split(/[\\/]/).pop()} :: ${i.path} :: ${i.message}`)
      .join("\n");
  };

  it("reports a gap count that does not match the answers", () => {
    const out = broken((l) => {
      ((l["exercises"] as Record<string, unknown>[])[2] as Record<string, unknown>)["answers"] = [
        ["am"],
      ];
    });
    expect(out).toContain("a1-m01-l01.json");
    expect(out).toContain("exercises.2.answers");
  });
  it("reports a block that points at a missing exercise", () => {
    const out = broken((l) => {
      ((l["blocks"] as Record<string, unknown>[])[1] as Record<string, unknown>)["exerciseId"] =
        "ghost";
    });
    expect(out).toContain("unknown exercise ghost");
  });
  it("reports an exercise that is not placed in any block", () => {
    const out = broken((l) => {
      l["blocks"] = (l["blocks"] as Record<string, unknown>[]).filter(
        (b) => b["exerciseId"] !== "intro-my-name",
      );
    });
    expect(out).toContain("intro-my-name is not placed in any block");
  });
  it("reports a correct index outside the options and unknown skills", () => {
    const out = broken((l) => {
      ((l["exercises"] as Record<string, unknown>[])[0] as Record<string, unknown>)[
        "correctIndex"
      ] = 9;
      (l["skills"] as string[]).push("juggling");
    });
    expect(out).toContain("correctIndex is outside options");
    expect(out).toContain("skills.2");
  });
  it("reports duplicate lesson ids and broken JSON", () => {
    const dup = broken((l) => {
      l["id"] = "a1-m01-l02";
    });
    expect(dup).toContain("duplicate id");
    const dir = mkdtempSync(join(tmpdir(), "content-"));
    cpSync(DATA_DIR, dir, { recursive: true });
    writeFileSync(join(dir, "a1", "a1-m01-l01.json"), "{ not json");
    expect(formatIssues(loadContent(dir).issues)).toContain("invalid JSON");
  });
});

describe("compiled bundle", () => {
  it("is up to date with the data directory (run build:bundle after editing content)", () => {
    const current = readFileSync(new URL("./bundle.generated.ts", import.meta.url), "utf8");
    expect(current).toBe(render());
  });
  it("loads, matches the validated files and exposes lookups plus a stable version", () => {
    const bundle = getContent();
    const fromFiles = loadContent();
    expect(bundle.lessons.map((l) => l.id)).toEqual(fromFiles.lessons.map((l) => l.id));
    expect(bundle.lessonById.get("a1-m01-l01")?.title).toContain("Greetings");
    expect(bundle.exerciseById.get("be-she-teacher")?.lesson.id).toBe("a1-m01-l01");
    expect(bundle.version).toMatch(/^[0-9a-f]{8}$/);
    expect(getContent().version).toBe(bundle.version);
  });
});
