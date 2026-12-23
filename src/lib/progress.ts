// Where an application stands, from the loan officer's point of view: what is the next thing to do?
import type { Application, DocType } from "./api";

export type Step = {
  /** Short instruction shown to the officer. */
  label: string;
  tone: "todo" | "wait" | "problem" | "ready" | "done";
};

export const REQUIRED_DOCS: DocType[] = ["cid_card", "payslip", "salary_certificate"];

const IN_PROGRESS = new Set(["queued", "processing"]);

export function nextStep(app: Application): Step {
  if (app.status === "approved") return { label: `Approved by ${app.approved_by}`, tone: "done" };

  const active = app.documents.filter((d) => d.status !== "rejected");
  const present = new Set(active.map((d) => d.doc_type));
  const missing = REQUIRED_DOCS.filter((t) => !present.has(t));
  const reading = active.filter((d) => IN_PROGRESS.has(d.status)).length;
  const failed = active.filter((d) => d.status === "failed").length;
  const toReview = active.filter((d) => d.status === "needs_review" || d.status === "ready").length;
  const problems = app.checks.filter((c) => c.severity === "error").length;

  if (active.length === 0) return { label: "Upload the applicant's documents", tone: "todo" };
  if (reading) return { label: `Reading ${reading} document${reading > 1 ? "s" : ""}`, tone: "wait" };
  if (failed) return { label: `${failed} document${failed > 1 ? "s" : ""} could not be read`, tone: "problem" };
  if (toReview) return { label: `Check ${toReview} document${toReview > 1 ? "s" : ""}`, tone: "todo" };
  if (problems) return { label: `${problems} mismatch${problems > 1 ? "es" : ""} between documents`, tone: "problem" };
  if (missing.length) return { label: `Missing: ${missing.map(docName).join(", ")}`, tone: "todo" };
  if (!app.eligibility) return { label: "Enter the loan details", tone: "todo" };
  const r = app.rating;
  if (!r) return { label: "Enter the loan details", tone: "todo" };
  if (r.risk === "high") return { label: `High repayment risk (${r.score}/100)`, tone: "problem" };
  if (r.risk === "medium") return { label: `Medium risk (${r.score}/100): check the reasons`, tone: "todo" };
  return { label: `Low risk (${r.score}/100), ready for your approval`, tone: "ready" };
}

export function docName(t: DocType) {
  return { cid_card: "CID card", payslip: "payslip", salary_certificate: "salary certificate" }[t];
}
