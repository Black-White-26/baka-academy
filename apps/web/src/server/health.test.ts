import { describe, expect, it } from "vitest";
import { healthResponseSchema } from "@baka/contracts";
import { checkDatabase, createHealthHandler } from "./health";

const req = (headers: Record<string, string> = {}) =>
  new Request("http://app.test/api/v1/health", { headers });

describe("health endpoint (US-007)", () => {
  it("reports ok and conforms to the contract, echoing a valid request id", async () => {
    const res = await createHealthHandler({ checkDb: async () => "unconfigured" })(
      req({ "x-request-id": "abcdef123456" }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-request-id")).toBe("abcdef123456");
    expect(healthResponseSchema.safeParse(await res.json()).success).toBe(true);
  });
  it("mints a request id when the inbound one is malformed", async () => {
    const res = await createHealthHandler({ checkDb: async () => "ok" })(
      req({ "x-request-id": "bad id!!" }),
    );
    expect(res.headers.get("x-request-id")).not.toBe("bad id!!");
  });
  it("returns 503 degraded when the database check fails", async () => {
    const res = await createHealthHandler({ checkDb: async () => "error" })(req());
    expect(res.status).toBe(503);
    expect(((await res.json()) as { data: { status: string } }).data.status).toBe("degraded");
  });
  it("is unconfigured without a DATABASE_URL", async () => {
    expect(await checkDatabase(undefined)).toBe("unconfigured");
  });
});
