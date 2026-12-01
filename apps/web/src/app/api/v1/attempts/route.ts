import { getServices } from "@/server/container";
import { createAttemptRoutes } from "@/server/routes/learning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = (request: Request) => createAttemptRoutes(getServices()).POST(request);
