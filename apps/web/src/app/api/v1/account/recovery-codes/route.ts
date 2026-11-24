import { getServices } from "@/server/container";
import { createRecoveryCodesRoutes } from "@/server/routes/account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = (request: Request) => createRecoveryCodesRoutes(getServices()).POST(request);
