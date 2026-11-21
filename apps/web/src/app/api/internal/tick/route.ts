import { createTickHandler, defaultTickDeps } from "@/server/tick";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return createTickHandler(defaultTickDeps())(request);
}
