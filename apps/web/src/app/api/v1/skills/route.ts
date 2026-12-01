import { getServices } from "@/server/container";
import { createSkillsRoutes } from "@/server/routes/learning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (request: Request) => createSkillsRoutes(getServices()).GET(request);
