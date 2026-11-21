import { getServerEnv } from "./env";
import { pingDatabase } from "./db/client";
import { getRequestId, jsonResponse } from "./request";

export type DbStatus = "ok" | "unconfigured" | "error";

export async function checkDatabase(url: string | undefined): Promise<DbStatus> {
  if (!url) return "unconfigured";
  try {
    await pingDatabase(url);
    return "ok";
  } catch {
    return "error";
  }
}

export function createHealthHandler(deps: { checkDb: () => Promise<DbStatus>; now?: () => Date }) {
  return async function GET(request: Request): Promise<Response> {
    const requestId = getRequestId(request);
    const database = await deps.checkDb();
    const status = database === "error" ? "degraded" : "ok";
    return jsonResponse(
      { status, app: "ok", database, time: (deps.now?.() ?? new Date()).toISOString() },
      requestId,
      { status: status === "ok" ? 200 : 503 },
    );
  };
}

export const defaultHealthHandler = () => {
  const env = getServerEnv();
  return createHealthHandler({ checkDb: () => checkDatabase(env.DATABASE_URL) });
};
