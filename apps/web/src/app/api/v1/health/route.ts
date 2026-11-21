import { defaultHealthHandler } from "@/server/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return defaultHealthHandler()(request);
}
