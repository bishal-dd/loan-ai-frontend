// Small typed wrapper around the FastAPI backend.
// Types come from src/lib/api-types.ts. Regenerate them after backend changes with `bun run api:types`.
import type { components } from "./api-types";

type S = components["schemas"];
export type Application = S["ApplicationOut"];
export type DocumentSummary = S["DocumentSummary"];
export type DocumentOut = S["DocumentOut"];
export type Field = S["FieldOut"];
export type Flag = S["FlagOut"];
export type Check = S["CheckOut"];
export type Audit = S["AuditOut"];
export type AppStatus = S["AppStatus"];
export type DocStatus = S["DocStatus"];
export type DocType = S["DocType"];
export type Eligibility = S["EligibilityOut"];
export type Rating = S["RatingOut"];
export type LoanRequestIn = S["LoanRequestIn"];

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  cid_card: "CID card",
  payslip: "Payslip",
  salary_certificate: "Salary certificate",
};

/** Every API error is `{"detail": "..."}`; this keeps the status code and message together. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// On the server (Server Components) call the backend directly; in the browser go through the /api proxy.
function baseUrl() {
  return typeof window === "undefined" ? (process.env.API_URL ?? "http://localhost:8080") : "/api";
}

export const USER_KEY = "bank-ocr.user";

/** The acting reviewer, sent as X-User until real logins exist (Phase 4). Browser only. */
export function currentUser(): string {
  if (typeof window === "undefined") return "";
  return (localStorage.getItem(USER_KEY) ?? "").trim();
}

type Options = { method?: string; body?: unknown; form?: FormData };

export const NO_USER_MESSAGE = "Type your name in the Reviewer box (top right) first.";

async function errorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data.detail === "string") return data.detail;
    if (data.detail) return JSON.stringify(data.detail); // 422 validation errors are a list
  } catch {
    /* not JSON: fall through */
  }
  return `${res.status} ${res.statusText}`;
}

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

export const listApplications = (status?: AppStatus) =>
  api<Application[]>(`/applications${status ? `?status=${status}` : ""}`);

export const getApplication = (id: string) => api<Application>(`/applications/${id}`);

export const createApplication = (body: { applicant_name?: string; reference?: string }) =>
  api<Application>("/applications", { method: "POST", body });

export const uploadDocument = (applicationId: string, docType: DocType, file: File) => {
  const form = new FormData();
  form.append("doc_type", docType);
  form.append("file", file);
  return api<DocumentOut>(`/applications/${applicationId}/documents`, { method: "POST", form });
};

export const reprocessDocument = (id: string) => api<DocumentOut>(`/documents/${id}/reprocess`, { method: "POST" });

export const approveApplication = (id: string, body: { note?: string; override_reason?: string }) =>
  api<Application>(`/applications/${id}/approve`, { method: "POST", body });

/** Enter or change the requested loan; the response carries the fresh eligibility result. */
export const setLoan = (id: string, body: LoanRequestIn) =>
  api<Application>(`/applications/${id}/loan`, { method: "PUT", body });

/** Ask DeepSeek to explain the current repayment rating (no-op if the saved summary is still current). */
export const summariseRating = (id: string) =>
  api<Application>(`/applications/${id}/rating/summary`, { method: "POST" });

export const getAudit = (id: string) => api<Audit[]>(`/applications/${id}/audit`);

/** Export goes through fetch (not a plain link) so X-User reaches the audit log. Browser only. */
export async function downloadExport(app: Application, format: "json" | "csv") {
  const user = currentUser();
  if (!user) throw new ApiError(0, NO_USER_MESSAGE);
  const res = await fetch(`/api/applications/${app.id}/export?format=${format}`, {
    headers: { "X-User": user },
    cache: "no-store",
  });
  if (!res.ok) throw new ApiError(res.status, await errorMessage(res));
  const blob = format === "json" ? new Blob([JSON.stringify(await res.json(), null, 2)], { type: "application/json" }) : await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `application-${app.reference || app.id}.${format}`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Upload limits, mirrored from app/api/documents.py so the officer gets instant feedback. */
export const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff"];
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

// ---------- Screen 3: document review ----------
export const getDocument = (id: string, includeText = true) =>
  api<DocumentOut>(`/documents/${id}?include_text=${includeText}`);

/** The original upload. Use as <img src>; goes through the /api proxy. */
export const documentImageUrl = (id: string) => `/api/documents/${id}/image`;

/** Send whatever the officer typed; the API normalises it ("Nu. 74,206/-" → "74206") and re-runs the rules. */
export const correctField = (id: string, name: string, value: string | null, note?: string) =>
  api<DocumentOut>(`/documents/${id}/fields/${name}`, { method: "PATCH", body: { value, note } });

export const resolveFlag = (id: string, flagId: number, note?: string) =>
  api<DocumentOut>(`/documents/${id}/flags/${flagId}/resolve`, { method: "POST", body: { note } });

export const approveDocument = (id: string, note?: string) =>
  api<DocumentOut>(`/documents/${id}/approve`, { method: "POST", body: { note } });

export const rejectDocument = (id: string, note: string) =>
  api<DocumentOut>(`/documents/${id}/reject`, { method: "POST", body: { note } });

export const reopenDocument = (id: string) => api<DocumentOut>(`/documents/${id}/reopen`, { method: "POST" });

/** Friendly labels for field names (see FIELDS in app/pipeline/extract.py). Unknown names fall back to the raw name. */
export const FIELD_LABELS: Record<string, string> = {
  full_name: "Full name",
  cid_no: "CID number",
  dob: "Date of birth",
  dzongkhag: "Dzongkhag",
  employer: "Employer",
  designation: "Designation",
  month: "Salary month",
  gross_salary: "Gross salary",
  total_deductions: "Total deductions",
  net_salary: "Net salary",
};

export const AMOUNT_FIELDS = new Set(["gross_salary", "total_deductions", "net_salary"]);

/** "105000" → "Nu. 1,05,000" (Indian/Bhutanese lakh grouping). */
export function formatNu(value: string | null | undefined) {
  if (!value || !/^\d+$/.test(value)) return null;
  return "Nu. " + Number(value).toLocaleString("en-IN");
}
