import { api, ApiError, currentUser, errorMessage, NO_USER_MESSAGE } from "@/src/lib/api-client";
import type { DocumentOut } from "@/src/features/documents/types/document";
import type {
  Application,
  ApproveApplicationInput,
  Audit,
  CreateApplicationInput,
} from "../types/application";

// GET /applications
// The API has no total count, search or sort yet, so the queue loads up to 500 and does those in the browser.
export const getApplications = () => api<Application[]>("/applications?limit=500");

// GET /applications/:id
export const getApplication = (id: string) => api<Application>(`/applications/${id}`);

// POST /applications
export const createApplication = (body: CreateApplicationInput) =>
  api<Application>("/applications", { method: "POST", body });

// PATCH /applications/:id (name, reference or loan product)
export const updateApplication = (id: string, body: Partial<CreateApplicationInput>) =>
  api<Application>(`/applications/${id}`, { method: "PATCH", body });

// POST /applications/:id/documents (multipart). `requirement` is the checklist key ("payslip", "guarantor_cid",
// "work_order"...): the backend works out the document type and whose it is. The model reads it in the background.
export const uploadDocument = (applicationId: string, requirement: string, file: File) => {
  const form = new FormData();
  form.append("requirement", requirement);
  form.append("file", file);
  return api<DocumentOut>(`/applications/${applicationId}/documents`, { method: "POST", form });
};

// POST /applications/:id/approve (409 when there are open problems and no override_reason)
export const approveApplication = (id: string, body: ApproveApplicationInput) =>
  api<Application>(`/applications/${id}/approve`, { method: "POST", body });

// GET /applications/:id/audit
// POST /applications/:id/reject | return (a reason is required; return reopens on the next upload)
export const decideApplication = (id: string, decision: "reject" | "return", reason: string) =>
  api<Application>(`/applications/${id}/${decision}`, { method: "POST", body: { reason } });

export const getAudit = (id: string) => api<Audit[]>(`/applications/${id}/audit`);

/** GET /applications/:id/export, saved as a file. Uses fetch (not a link) so X-User reaches the audit log. */
export async function downloadExport(app: Application, format: "json" | "csv") {
  const user = currentUser();
  if (!user) throw new ApiError(0, NO_USER_MESSAGE);
  const res = await fetch(`/api/applications/${app.id}/export?format=${format}`, {
    headers: { "X-User": user },
    cache: "no-store",
  });
  if (!res.ok) throw new ApiError(res.status, await errorMessage(res));
  const blob =
    format === "json"
      ? new Blob([JSON.stringify(await res.json(), null, 2)], { type: "application/json" })
      : await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `application-${app.reference || app.id}.${format}`;
  a.click();
  URL.revokeObjectURL(a.href);
}
