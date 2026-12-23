import { api } from "@/src/lib/api-client";
import type { DocumentOut } from "../types/document";

// GET /documents/:id (page text is large: leave it out where it isn't shown)
export const getDocument = (id: string, includeText = true) =>
  api<DocumentOut>(`/documents/${id}?include_text=${includeText}`);

/** The original upload, for <img src>. Goes through the /api proxy. */
export const documentImageUrl = (id: string) => `/api/documents/${id}/image`;

// PATCH /documents/:id/fields/:name. Send what the officer typed; the API normalises it and re-runs the rules.
export const correctField = (id: string, name: string, value: string | null, note?: string) =>
  api<DocumentOut>(`/documents/${id}/fields/${name}`, { method: "PATCH", body: { value, note } });

// POST /documents/:id/flags/:flagId/resolve
export const resolveFlag = (id: string, flagId: number, note?: string) =>
  api<DocumentOut>(`/documents/${id}/flags/${flagId}/resolve`, { method: "POST", body: { note } });

// POST /documents/:id/approve | reject | reopen
export const approveDocument = (id: string, note?: string) =>
  api<DocumentOut>(`/documents/${id}/approve`, { method: "POST", body: { note } });

export const rejectDocument = (id: string, note: string) =>
  api<DocumentOut>(`/documents/${id}/reject`, { method: "POST", body: { note } });

export const reopenDocument = (id: string) => api<DocumentOut>(`/documents/${id}/reopen`, { method: "POST" });

// POST /documents/:id/reprocess: the model reads it again (replaces its values and any fixes)
export const reprocessDocument = (id: string) => api<DocumentOut>(`/documents/${id}/reprocess`, { method: "POST" });
