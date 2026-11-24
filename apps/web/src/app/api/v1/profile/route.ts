import { getServices } from "@/server/container";
import { createProfileRoutes } from "@/server/routes/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (request: Request) => createProfileRoutes(getServices()).GET(request);
export const PATCH = (request: Request) => createProfileRoutes(getServices()).PATCH(request);
