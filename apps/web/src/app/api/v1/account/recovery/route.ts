import { getServices } from "@/server/container";
import { createRecoveryRoutes } from "@/server/routes/account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = (request: Request) => createRecoveryRoutes(getServices()).POST(request);
