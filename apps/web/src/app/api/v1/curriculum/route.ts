import { getServices } from "@/server/container";
import { createCurriculumRoutes } from "@/server/routes/learning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (request: Request) => createCurriculumRoutes(getServices()).GET(request);
