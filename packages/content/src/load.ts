import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { validateContent, type Issue, type RawFile } from "./validate";

export { formatIssues, type Issue } from "./validate";
export const DATA_DIR = fileURLToPath(new URL("../data", import.meta.url));

/** CI-time loader: validates every content file on disk and returns typed content plus readable issues. */
export function loadContent(dir: string = DATA_DIR) {
  const moduleFiles: RawFile[] = [];
  const lessonFiles: RawFile[] = [];
  const issues: Issue[] = [];
  for (const level of readdirSync(dir)) {
    const levelDir = join(dir, level);
    for (const name of readdirSync(levelDir)
      .filter((n) => n.endsWith(".json"))
      .sort()) {
      const file = join(levelDir, name);
      try {
        const value: unknown = JSON.parse(readFileSync(file, "utf8"));
        (name === "modules.json" ? moduleFiles : lessonFiles).push({ file, value });
      } catch (e) {
        issues.push({ file, path: "(file)", message: `invalid JSON: ${(e as Error).message}` });
      }
    }
  }
  const result = validateContent(moduleFiles, lessonFiles);
  return { ...result, issues: [...issues, ...result.issues] };
}
