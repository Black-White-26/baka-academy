import type { ContentModule, Exercise, Lesson } from "@baka/contracts";
import { LESSON_FILES, MODULE_FILES } from "./bundle.generated";
import { formatIssues, hashContent, validateContent } from "./validate";

export interface ContentBundle {
  modules: ContentModule[];
  lessons: Lesson[];
  /** Fingerprint of the whole release; changes whenever any lesson changes (offline cache key). */
  version: string;
  lessonById: ReadonlyMap<string, Lesson>;
  exerciseById: ReadonlyMap<string, { exercise: Exercise; lesson: Lesson }>;
  moduleOrder: ReadonlyMap<string, number>;
}

let cached: ContentBundle | undefined;

/** Validates the compiled-in content once per instance. A broken bundle fails loudly (and CI catches it first). */
export function getContent(): ContentBundle {
  if (cached) return cached;
  const { modules, lessons, issues } = validateContent(MODULE_FILES, LESSON_FILES);
  if (issues.length) throw new Error(`Invalid compiled content:\n${formatIssues(issues)}`);
  const sortedModules = [...modules].sort(
    (a, b) => a.position - b.position || a.id.localeCompare(b.id),
  );
  const sortedLessons = [...lessons].sort(
    (a, b) =>
      sortedModules.findIndex((m) => m.id === a.moduleId) -
        sortedModules.findIndex((m) => m.id === b.moduleId) || a.position - b.position,
  );
  const exerciseById = new Map<string, { exercise: Exercise; lesson: Lesson }>();
  for (const lesson of sortedLessons)
    for (const exercise of lesson.exercises) exerciseById.set(exercise.id, { exercise, lesson });
  cached = {
    modules: sortedModules,
    lessons: sortedLessons,
    version: hashContent(JSON.stringify([sortedModules, sortedLessons])),
    lessonById: new Map(sortedLessons.map((l) => [l.id, l])),
    exerciseById,
    moduleOrder: new Map(sortedModules.map((m, i) => [m.id, i])),
  };
  return cached;
}
