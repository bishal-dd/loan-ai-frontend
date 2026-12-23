import { api } from "@/src/lib/api-client";
import type { Application, LoanRequestIn } from "@/src/features/applications/types/application";

// PUT /applications/:id/loan: enter or change the requested loan; returns the application with a fresh rating
export const setLoan = (id: string, body: LoanRequestIn) =>
  api<Application>(`/applications/${id}/loan`, { method: "PUT", body });

// POST /applications/:id/rating/summary: DeepSeek explains the current rating (no-op if the saved one is current)
export const summariseRating = (id: string) =>
  api<Application>(`/applications/${id}/rating/summary`, { method: "POST" });
