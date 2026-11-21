import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const dir = fileURLToPath(new URL("../../../../../drizzle", import.meta.url));

describe("migrations (TC-002)", () => {
  it("apply in order to an empty Postgres and create the expected tables", async () => {
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    expect(files.length).toBeGreaterThan(0);
    const db = new PGlite();
    for (const f of files) {
      for (const stmt of readFileSync(join(dir, f), "utf8").split("--> statement-breakpoint")) {
        if (stmt.trim()) await db.exec(stmt);
      }
    }
    const res = await db.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public'",
    );
    expect(res.rows.map((r) => r.table_name)).toContain("content_release");
    await db.close();
  });
});
