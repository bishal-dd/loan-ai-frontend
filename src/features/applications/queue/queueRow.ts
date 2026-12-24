// What the queue shows for one application, worked out only from what GET /applications returns.
import type { Tone } from "@/src/components/ledger";
import { IN_PROGRESS } from "@/src/features/documents/types/document";
import { nextStep } from "../progress";
import { openWarnings } from "../work";
import type { Application } from "../types/application";

export type Attention = { total: number; parts: string[] };

/**
 * Things an officer has to deal with: open flags on documents, documents that couldn't be read, mismatches
 * between documents, and required documents not uploaded yet. Approved applications have none.
 */
export function attention(a: Application): Attention {
  if (a.status !== "open") return { total: 0, parts: [] };
  const active = a.documents.filter((d) => d.status !== "rejected");
  const flags = active.reduce((n, d) => n + d.open_flags, 0);
  const unreadable = active.filter((d) => d.status === "failed").length;
  const mismatches = a.checks.filter((c) => c.severity === "error").length;
  const warnings = openWarnings(a).length;
  const missing = a.checklist.filter((c) => c.required && c.state === "missing").length;
  const parts = [
    flags && `${flags} open flag${flags === 1 ? "" : "s"}`,
    unreadable && `${unreadable} unreadable`,
    mismatches && `${mismatches} mismatch${mismatches === 1 ? "" : "es"}`,
    warnings && `${warnings} warning${warnings === 1 ? "" : "s"} to settle`,
    missing && `${missing} missing document${missing === 1 ? "" : "s"}`,
  ].filter(Boolean) as string[];
  return { total: flags + unreadable + mismatches + warnings + missing, parts };
}

/** Waiting for the model to finish reading: nothing for the officer to do yet. */
export const isWaiting = (a: Application) =>
  a.status === "open" && a.documents.some((d) => IN_PROGRESS.has(d.status));

/**
 * Status in a word or two (for the badge), and the next step in full (shown under it).
 * Amber only when the officer has something to check; grey while waiting (for documents or the model);
 * red for a problem; navy when it's ready for a decision; green once approved.
 */
export function status(a: Application): { label: string; tone: Tone; detail: string } {
  const step = nextStep(a);
  const active = a.documents.filter((d) => d.status !== "rejected");
  const toCheck = active.some((d) => d.status === "needs_review" || d.status === "ready");
  if (a.status === "approved" && a.approved_with_exceptions) {
    const n = a.approved_with_exceptions.items.length;
    return { label: "Approved with exceptions", tone: "caution", detail: `${n} item${n === 1 ? "" : "s"} open when approved` };
  }
  if (a.status === "approved") return { label: "Approved", tone: "pos", detail: step.label };
  if (a.status === "rejected") return { label: "Rejected", tone: "neutral", detail: step.label };
  if (a.status === "returned") return { label: "Returned", tone: "neutral", detail: a.decision_note ?? step.label };
  if (isWaiting(a)) return { label: "Reading", tone: "neutral", detail: step.label };
  if (step.tone === "problem") return { label: "Problem", tone: "neg", detail: step.label };
  if (step.tone === "ready") return { label: "Ready to decide", tone: "accent", detail: step.label };
  if (toCheck) return { label: "To check", tone: "caution", detail: step.label };
  if (active.length === 0 || a.checklist.some((c) => c.required && c.state === "missing")) {
    return { label: "Waiting for documents", tone: "neutral", detail: step.label };
  }
  return { label: "To check", tone: "caution", detail: step.label }; // e.g. loan details to enter, medium risk
}
