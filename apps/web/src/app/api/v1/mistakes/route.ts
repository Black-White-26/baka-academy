import { getServices } from "@/server/container";
import { createMistakesRoutes } from "@/server/routes/learning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (request: Request) => createMistakesRoutes(getServices()).GET(request);
