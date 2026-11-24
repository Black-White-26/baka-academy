import { getServices } from "@/server/container";
import { createMeRoutes } from "@/server/routes/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (request: Request) => createMeRoutes(getServices()).GET(request);
