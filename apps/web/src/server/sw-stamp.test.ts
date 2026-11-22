import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../../", import.meta.url));

describe("service worker build stamping (TC-003)", () => {
  it("replaces every build-id placeholder so each release gets a new shell cache", () => {
    execFileSync("node", ["scripts/stamp-sw.mjs"], { cwd: root });
    const sw = readFileSync(`${root}apps/web/public/sw.js`, "utf8");
    expect(sw).not.toContain("__BUILD_ID__");
    expect(sw).toMatch(/const BUILD_ID = "[A-Za-z0-9-]+";/);
  });
});
