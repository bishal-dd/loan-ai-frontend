// Shapes come from the backend's OpenAPI schema (src/lib/api-types.ts, regenerate with `pnpm api:types`).
import type { components } from "@/src/lib/api-types";

type S = components["schemas"];

export type DocumentOut = S["DocumentOut"];
export type DocumentSummary = S["DocumentSummary"];
export type DocStatus = S["DocStatus"];
export type DocType = S["DocType"];
export type Field = S["FieldOut"];
export type Flag = S["FlagOut"];

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  cid_card: "CID card",
  payslip: "Payslip",
  salary_certificate: "Service letter",
  trade_licence: "Licence",
  lagthram: "Lagthram",
  bank_statement: "Bank statement",
  other: "Document",
};

/** What a document is, in the product's words ("Guarantor's payslip", "Work order") when known. */
export const docLabel = (d: { doc_type: DocType; requirement_label?: string | null }) =>
  d.requirement_label || DOC_TYPE_LABELS[d.doc_type];

/** Friendly labels for field names (see FIELDS in the backend's app/pipeline/extract.py). */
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
  licence_no: "Licence number",
  business_name: "Business name",
  business_activity: "Line of business",
  expiry_date: "Valid until",
  thram_no: "Thram number",
  plot_no: "Plot number",
  area: "Area",
  village: "Village",
  gewog: "Gewog",
  account_no: "Account number",
  bank_name: "Bank",
  period_from: "Statement from",
  period_to: "Statement to",
  total_credits: "Total money in",
  closing_balance: "Closing balance",
};

export const AMOUNT_FIELDS = new Set(["gross_salary", "total_deductions", "net_salary", "total_credits", "closing_balance"]);

/** Upload limits, mirrored from the backend's app/api/documents.py so the officer gets instant feedback. */
export const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff"];
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

/** The model is still reading these. */
export const IN_PROGRESS = new Set<DocStatus>(["queued", "processing"]);
/** Read and waiting for the officer. */
export const REVIEWABLE = new Set<DocStatus>(["ready", "needs_review"]);

/** Finished reading and not thrown out: these documents have fields and take part in the checks. */
export const isUsable = (d: { status: DocStatus }) => !IN_PROGRESS.has(d.status) && d.status !== "failed" && d.status !== "rejected";
