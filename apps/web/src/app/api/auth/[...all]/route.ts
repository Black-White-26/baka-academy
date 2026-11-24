import { getServices } from "@/server/container";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handler = (request: Request) => getServices().auth.handler(request);
export { handler as GET, handler as POST };
