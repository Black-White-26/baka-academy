import { getServices } from "@/server/container";
import { createLessonProgressRoutes } from "@/server/routes/learning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PUT = (request: Request) => createLessonProgressRoutes(getServices()).PUT(request);
