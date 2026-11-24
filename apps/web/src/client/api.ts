export type ApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      status: number;
      code: string;
      detail: string;
      errors: { path: string; message: string }[];
    };

/** Same-origin JSON helper. Mutations send the Origin header automatically (browsers always do for fetch POST/PATCH/PUT). */
export async function api<T>(
  path: string,
  init: { method?: string; json?: unknown } = {},
): Promise<ApiResult<T>> {
  const res = await fetch(path, {
    method: init.method ?? "GET",
    credentials: "same-origin",
    headers: init.json !== undefined ? { "content-type": "application/json" } : {},
    ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : {}),
  });
  if (res.status === 204) return { ok: true, data: undefined as T };
  const body: unknown = await res.json().catch(() => ({}));
  if (res.ok) return { ok: true, data: (body as { data: T }).data };
  const p = body as {
    code?: string;
    detail?: string;
    errors?: { path: string; message: string }[];
  };
  return {
    ok: false,
    status: res.status,
    code: p.code ?? "INTERNAL",
    detail: p.detail ?? "Something went wrong.",
    errors: p.errors ?? [],
  };
}
