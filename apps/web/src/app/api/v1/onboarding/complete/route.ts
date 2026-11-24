import { getServices } from "@/server/container";
import { createOnboardingCompleteRoutes } from "@/server/routes/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = (request: Request) =>
  createOnboardingCompleteRoutes(getServices()).POST(request);
