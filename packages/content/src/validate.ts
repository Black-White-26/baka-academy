import { lessonSchema, moduleSchema, type ContentModule, type Lesson } from "@baka/contracts";

export interface Issue {
  file: string;
  path: string;
  message: string;
}

export interface RawFile {
  file: string;
  value: unknown;
}

/** Pure validation shared by the file loader (CI) and the compiled bundle (runtime). No I/O. */
export function validateContent(
  moduleFiles: readonly RawFile[],
  lessonFiles: readonly RawFile[],
): { modules: ContentModule[]; lessons: Lesson[]; issues: Issue[] } {
  const modules: ContentModule[] = [];
  const lessons: Lesson[] = [];
  const issues: Issue[] = [];

  for (const { file, value } of moduleFiles) {
    if (!Array.isArray(value)) {
      issues.push({ file, path: "(root)", message: "modules.json must be an array" });
      continue;
    }
    value.forEach((m, i) => {
      const r = moduleSchema.safeParse(m);
      if (r.success) modules.push(r.data);
      else
        r.error.issues.forEach((x) =>
          issues.push({ file, path: `[${i}].${x.path.join(".")}`, message: x.message }),
        );
    });
  }
  for (const { file, value } of lessonFiles) {
    const r = lessonSchema.safeParse(value);
    if (r.success) lessons.push(r.data);
    else
      r.error.issues.forEach((x) =>
        issues.push({ file, path: x.path.join("."), message: x.message }),
      );
  }

  // Cross-file integrity: unique ids, lessons point at real modules, positions unique per module.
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
    if (!modules.some((m) => m.id === l.moduleId)) {
      issues.push({
        file: `lesson ${l.id}`,
        path: "moduleId",
        message: `unknown module ${l.moduleId}`,
      });
    }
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

export function formatIssues(issues: readonly Issue[]): string {
  return issues.map((i) => `${i.file} :: ${i.path} :: ${i.message}`).join("\n");
}

/** Small synchronous content fingerprint (FNV-1a, 32-bit) - identifies a content release, not a security hash. */
export function hashContent(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
