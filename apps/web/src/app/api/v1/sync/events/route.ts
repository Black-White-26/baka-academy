import { getServices } from "@/server/container";
import { createSyncEventsRoutes } from "@/server/routes/learning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = (request: Request) => createSyncEventsRoutes(getServices()).POST(request);
