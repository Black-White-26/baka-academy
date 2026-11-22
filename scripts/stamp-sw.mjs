// Generates apps/web/public/sw.js from the template, stamping a build id (git sha or timestamp).
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let id;
try {
  id = execSync("git rev-parse --short HEAD", { cwd: root, stdio: ["ignore", "pipe", "ignore"] })
    .toString()
    .trim();
} catch {
  id = "";
}
if (!id) id = `t${Date.now().toString(36)}`;
const dirty = (() => {
  try {
    return (
      execSync("git status --porcelain", { cwd: root, stdio: ["ignore", "pipe", "ignore"] })
        .toString()
        .trim().length > 0
    );
  } catch {
    return false;
  }
})();
if (dirty) id += `-d${Date.now().toString(36)}`;
const tpl = readFileSync(join(root, "apps/web/public/sw.template.js"), "utf8");
const out = tpl.replaceAll("__BUILD_ID__", id);
if (out.includes("__BUILD_ID__"))
  throw new Error("service worker still contains an unstamped placeholder");
writeFileSync(join(root, "apps/web/public/sw.js"), out);
console.log(`service worker stamped with build id ${id}`);
