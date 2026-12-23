// Small fetch wrapper for the FastAPI backend. Feature `api/` files build on it.
// The browser only ever calls /api/... on this Next.js server, which forwards to the backend
// (see next.config.ts): one address, no CORS, and the backend stays inside the bank's network.

/** Every API error is `{"detail": "..."}`; this keeps the status code and message together. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const USER_KEY = "bank-ocr.user";
export const NO_USER_MESSAGE = "Type your name in the Reviewer box (top right) first.";

/** The acting reviewer, sent as X-User until real logins exist (Phase 4). Browser only. */
export function currentUser(): string {
  if (typeof window === "undefined") return "";
  return (localStorage.getItem(USER_KEY) ?? "").trim();
}

// On the server call the backend directly; in the browser go through the /api proxy.
function baseUrl() {
  return typeof window === "undefined" ? (process.env.API_URL ?? "http://localhost:8080") : "/api";
}

export async function errorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data.detail === "string") return data.detail;
    if (data.detail) return JSON.stringify(data.detail); // 422 validation errors are a list
  } catch {
    /* not JSON: fall through */
  }
  return `${res.status} ${res.statusText}`;
}

type Options = { method?: string; body?: unknown; form?: FormData };

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;
  if (opts.form) {
    body = opts.form; // the browser sets the multipart Content-Type itself
  } else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  const method = opts.method ?? "GET";
  const user = currentUser();
  // Every write ends up in the audit log, so it must say who did it.
  if (!user && method !== "GET" && typeof window !== "undefined") {
    throw new ApiError(0, NO_USER_MESSAGE);
  }
  if (user) headers["X-User"] = user;

  const res = await fetch(baseUrl() + path, { method, headers, body, cache: "no-store" });
  if (!res.ok) throw new ApiError(res.status, await errorMessage(res));
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
