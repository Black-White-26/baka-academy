import { applyRefresh, clampNextDue, shouldTick } from "./gate";

export interface Env {
  GATE: KVNamespace;
  APP_TICK_URL: string;
  TICK_HMAC_SECRET: string;
}

const KEY = "next_due_at";
const enc = new TextEncoder();

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export { hmacHex };

async function readNextDue(env: Env): Promise<number | null> {
  const raw = await env.GATE.get(KEY);
  const n = raw === null ? NaN : Number(raw);
  return Number.isFinite(n) ? n : null;
}

async function runTick(env: Env, now: number): Promise<void> {
  const body = "{}";
  const ts = String(now);
  const signature = await hmacHex(env.TICK_HMAC_SECRET, `${ts}.${body}`);
  const res = await fetch(env.APP_TICK_URL, {
    method: "POST",
    body,
    headers: { "content-type": "application/json", "x-timestamp": ts, "x-signature": signature },
  });
  if (!res.ok) {
    // Retry soon; never leave the gate closed after a failure.
    await env.GATE.put(KEY, String(now + 60));
    return;
  }
  const json = (await res.json()) as { data?: { nextDueAt?: number } };
  const requested = json.data?.nextDueAt;
  await env.GATE.put(
    KEY,
    String(clampNextDue(now, typeof requested === "number" ? requested : now + 3600)),
  );
}

export default {
  /** Cron trigger, every minute. Opens the app (and thus the database) only when due. */
  async scheduled(_event: ScheduledController, env: Env): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    if (shouldTick(now, await readNextDue(env))) await runTick(env, now);
  },

  /** POST /refresh {nextDueAt} signed with the same HMAC; called by the app when the schedule changes. */
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== "POST" || url.pathname !== "/refresh")
      return new Response("not found", { status: 404 });
    const body = await request.text();
    const ts = request.headers.get("x-timestamp") ?? "";
    const sig = request.headers.get("x-signature") ?? "";
    const now = Math.floor(Date.now() / 1000);
    const expected = await hmacHex(env.TICK_HMAC_SECRET, `${ts}.${body}`);
    if (sig !== expected || Math.abs(now - Number(ts)) > 120)
      return new Response("unauthorised", { status: 401 });
    const requested = Number((JSON.parse(body) as { nextDueAt?: number }).nextDueAt);
    if (!Number.isFinite(requested)) return new Response("bad request", { status: 400 });
    await env.GATE.put(KEY, String(applyRefresh(await readNextDue(env), requested)));
    return new Response(null, { status: 204 });
  },
} satisfies ExportedHandler<Env>;
