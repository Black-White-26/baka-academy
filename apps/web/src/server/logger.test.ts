import { describe, expect, it } from "vitest";
import { createLogger, redact } from "./logger";

describe("logger redaction (TC-081, TC-049)", () => {
  it("redacts sensitive keys and key-shaped values", () => {
    const lines: string[] = [];
    const log = createLogger(
      "debug",
      (l) => lines.push(l),
      {},
      () => new Date("2026-11-21T10:00:00Z"),
    );
    log.info("call", {
      authorization: "Bearer abc.def.ghi",
      apiKey: "AIzaSyA1234567890abcdefghijklmnop",
      body: { text: "my private diary" },
      note: "sent with sk-1234567890abcdefghij",
      route: "/api/v1/x",
    });
    const out = lines[0] ?? "";
    expect(out).not.toContain("abc.def.ghi");
    expect(out).not.toContain("AIzaSy");
    expect(out).not.toContain("private diary");
    expect(out).not.toContain("sk-1234567890");
    expect(out).toContain("/api/v1/x");
    expect(JSON.parse(out)).toMatchObject({
      level: "info",
      msg: "call",
      ts: "2026-11-21T10:00:00.000Z",
    });
  });
  it("respects levels and child bindings", () => {
    const lines: string[] = [];
    const log = createLogger("warn", (l) => lines.push(l)).child({ requestId: "req-12345678" });
    log.info("hidden");
    log.warn("shown");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("req-12345678");
  });
  it("redacts inside errors and arrays and truncates deep structures", () => {
    expect(redact(new Error("failed with Bearer secrettoken123"))).toEqual({
      name: "Error",
      message: "failed with [redacted]",
    });
    expect(redact([{ password: "x" }])).toEqual([{ password: "[redacted]" }]);
    let deep: Record<string, unknown> = {};
    const root = deep;
    for (let i = 0; i < 10; i++) {
      const next: Record<string, unknown> = {};
      deep["n"] = next;
      deep = next;
    }
    expect(JSON.stringify(redact(root))).toContain("[truncated]");
  });
});
