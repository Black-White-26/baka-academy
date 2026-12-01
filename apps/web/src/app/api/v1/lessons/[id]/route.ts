import { getServices } from "@/server/container";
import { createLessonRoutes } from "@/server/routes/learning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (request: Request) => createLessonRoutes(getServices()).GET(request);
