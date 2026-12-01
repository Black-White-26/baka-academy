import { getServices } from "@/server/container";
import { createLearningNextRoutes } from "@/server/routes/learning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (request: Request) => createLearningNextRoutes(getServices()).GET(request);
