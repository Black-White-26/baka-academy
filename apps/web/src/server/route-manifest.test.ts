import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { ROUTE_MANIFEST } from "./http/route-manifest";

const API_DIR = fileURLToPath(new URL("../app/api", import.meta.url));
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

function* routeFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* routeFiles(p);
    else if (name === "route.ts") yield p;
  }
}

function discover(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const file of routeFiles(API_DIR)) {
    const path = "/api/" + relative(API_DIR, file).split(sep).slice(0, -1).join("/");
    const src = readFileSync(file, "utf8");
    const methods = new Set<string>();
    for (const m of METHODS) {
      if (new RegExp(`export\\s+(const|function|async\\s+function)\\s+${m}\\b`).test(src))
        methods.add(m);
      if (new RegExp(`\\bas\\s+${m}\\b`).test(src)) methods.add(m);
    }
    found.set(path, [...methods].sort());
  }
  return found;
}

describe("route manifest (TC-012)", () => {
  it("lists every route file and every exported method - nothing ships unclassified", () => {
    const found = discover();
    const declared = new Map(ROUTE_MANIFEST.map((r) => [r.path, [...r.methods].sort()]));
    expect([...found.keys()].sort()).toEqual([...declared.keys()].sort());
    for (const [path, methods] of found) expect(declared.get(path), path).toEqual(methods);
  });

  it("classifies every route and never marks a mutating public route without a note", () => {
    for (const r of ROUTE_MANIFEST) {
      expect(["public", "user", "internal"]).toContain(r.access);
      if (r.access === "public" && r.methods.some((m) => m !== "GET"))
        expect(r.note, r.path).toBeTruthy();
    }
  });
});
