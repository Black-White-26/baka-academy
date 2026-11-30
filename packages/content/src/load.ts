import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lessonSchema, moduleSchema, type ContentModule, type Lesson } from "@baka/contracts";

export const DATA_DIR = fileURLToPath(new URL("../data", import.meta.url));

export interface Issue {
  file: string;
  path: string;
  message: string;
}

function readJson(file: string): { value: unknown } | { issue: Issue } {
  try {
    return { value: JSON.parse(readFileSync(file, "utf8")) };
  } catch (e) {
    return { issue: { file, path: "(file)", message: `invalid JSON: ${(e as Error).message}` } };
  }
}

/** Validates every content file and returns typed content plus readable issues (file + JSON path). */
export function loadContent(dir: string = DATA_DIR): {
  modules: ContentModule[];
  lessons: Lesson[];
  issues: Issue[];
} {
  const modules: ContentModule[] = [];
  const lessons: Lesson[] = [];
  const issues: Issue[] = [];
  for (const level of readdirSync(dir)) {
    const levelDir = join(dir, level);
    for (const name of readdirSync(levelDir)
      .filter((n) => n.endsWith(".json"))
      .sort()) {
      const file = join(levelDir, name);
      const raw = readJson(file);
      if ("issue" in raw) {
        issues.push(raw.issue);
        continue;
      }
      if (name === "modules.json") {
        if (!Array.isArray(raw.value)) {
          issues.push({ file, path: "(root)", message: "modules.json must be an array" });
          continue;
        }
        raw.value.forEach((m, i) => {
          const r = moduleSchema.safeParse(m);
          if (r.success) modules.push(r.data);
          else
            r.error.issues.forEach((x) =>
              issues.push({ file, path: `[${i}].${x.path.join(".")}`, message: x.message }),
            );
        });
      } else {
        const r = lessonSchema.safeParse(raw.value);
        if (r.success) lessons.push(r.data);
        else
          r.error.issues.forEach((x) =>
            issues.push({ file, path: x.path.join("."), message: x.message }),
          );
      }
    }
  }
  // Cross-file integrity: unique ids, lessons point at real modules, positions are unique per module.
  const seen = new Map<string, string>();
  const claim = (id: string, owner: string) => {
    const prev = seen.get(id);
    if (prev)
      issues.push({
        file: owner,
        path: "id",
        message: `duplicate id "${id}" (also used by ${prev})`,
      });
    else seen.set(id, owner);
  };
  modules.forEach((m) => claim(m.id, `module ${m.id}`));
  lessons.forEach((l) => {
    claim(l.id, `lesson ${l.id}`);
    l.exercises.forEach((e) => claim(e.id, `exercise ${e.id} in lesson ${l.id}`));
    if (!modules.some((m) => m.id === l.moduleId))
      issues.push({
        file: `lesson ${l.id}`,
        path: "moduleId",
        message: `unknown module ${l.moduleId}`,
      });
  });
  const positions = new Set<string>();
  lessons.forEach((l) => {
    const key = `${l.moduleId}#${l.position}`;
    if (positions.has(key))
      issues.push({
        file: `lesson ${l.id}`,
        path: "position",
        message: `position ${l.position} already used in ${l.moduleId}`,
      });
    positions.add(key);
  });
  return { modules, lessons, issues };
}

export function formatIssues(issues: Issue[]): string {
  return issues.map((i) => `${i.file} :: ${i.path} :: ${i.message}`).join("\n");
}
