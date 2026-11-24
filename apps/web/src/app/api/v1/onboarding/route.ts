import { getServices } from "@/server/container";
import { createOnboardingRoutes } from "@/server/routes/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (request: Request) => createOnboardingRoutes(getServices()).GET(request);
export const PUT = (request: Request) => createOnboardingRoutes(getServices()).PUT(request);
