// US-006: server-only configuration must never appear in client-delivered files.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SERVER_ONLY_NAMES = [
  "DATABASE_URL",
  "TICK_HMAC_SECRET",
  "APP_URL",
  "LOG_LEVEL",
  "BETTER_AUTH_SECRET",
  "REGISTRATION_ENABLED",
];
const PATTERNS = [
  /sk-[A-Za-z0-9_-]{20,}/,
  /AIza[0-9A-Za-z_-]{30,}/,
  /gsk_[A-Za-z0-9]{20,}/,
  /postgres(ql)?:\/\/[^\s"']+/,
];
const dirs = [join(root, "apps/web/.next/static"), join(root, "apps/web/public")];

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(js|mjs|css|html|json|map|txt)$/.test(name)) yield p;
  }
}

const problems = [];
let scanned = 0;
for (const dir of dirs) {
  if (!existsSync(dir)) continue;
  for (const file of walk(dir)) {
    scanned++;
    // Better Auth's browser build ships a lazy env getter that only mentions the variable NAME (it reads
    // nothing in a browser). Ignore exactly that library pattern; our own schema and any value still fail.
    const text = readFileSync(file, "utf8").replace(
      /get BETTER_AUTH_SECRET\(\)\{return \w+\("BETTER_AUTH_SECRET"\)\}/g,
      "",
    );
    for (const n of SERVER_ONLY_NAMES)
      if (text.includes(n)) problems.push(`${file}: contains ${n}`);
    for (const re of PATTERNS) if (re.test(text)) problems.push(`${file}: matches ${re}`);
    for (const [k, v] of Object.entries(process.env)) {
      if (/(SECRET|KEY|TOKEN|DATABASE_URL)/.test(k) && v && v.length >= 12 && text.includes(v)) {
        problems.push(`${file}: contains the value of ${k}`);
      }
    }
  }
}
if (scanned === 0) {
  console.error("check-client-bundle: nothing scanned - run the build first");
  process.exit(2);
}
if (problems.length) {
  console.error(`Client bundle leak check FAILED:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(`Client bundle leak check passed (${scanned} files scanned).`);
