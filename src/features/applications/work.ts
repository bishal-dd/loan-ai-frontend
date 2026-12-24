// Everything still open on an application, most serious first. The header, its main button and the decision
// panel all read this list, so they never disagree. Worked out only from what GET /applications/{id} returns.
import { IN_PROGRESS, REVIEWABLE, type DocumentSummary } from "@/src/features/documents/types/document";
import type { Application } from "./types/application";

export type Target =
  | { kind: "document"; id: string }
  | { kind: "upload"; requirement: string }
  | { kind: "section"; id: "checks" | "repayment" };

export type WorkItem = {
  key: string;
  /** "1 document can't be read" */
  text: string;
  /** The button that goes to it. */
  action: string;
  target: Target | null;
  /**
   * true: approval can't happen until it's done (documents to decide, loan details for a scored product).
   * false: the officer may still approve, but must give a reason (the backend asks for one).
   */
  blocks: boolean;
};

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Decided either way: nothing on it can change any more. */
export const isLocked = (app: Application) => app.status === "approved" || app.status === "rejected";

export const activeDocs = (app: Application) => app.documents.filter((d) => d.status !== "rejected");

/** Yellow cross-document findings not settled yet (e.g. land in someone else's name without an NOC). */
export const openWarnings = (app: Application) =>
  app.checks.filter((c) => c.severity === "warning" && c.rule !== "missing_document" && !c.settled_by);

const WARNING_WORDS: Record<string, string> = {
  lagthram_owner: "land not in the applicant's name",
  statement_holder: "bank statement in another name",
  licence_owner: "licence name differs slightly",
  employer_mismatch: "employer differs slightly",
  salary_mismatch: "salary differs slightly",
  name_mismatch: "name written differently",
};

/** A score is provisional until every document it could use has been checked and approved by an officer. */
export const isProvisional = (app: Application) => activeDocs(app).some((d) => d.status !== "approved");

export function workItems(app: Application): WorkItem[] {
  if (app.status !== "open") return []; // decided, or waiting for the applicant
  const active = activeDocs(app);
  const failed = active.filter((d) => d.status === "failed");
  const flagged = active.filter((d) => d.status !== "approved" && d.status !== "failed" && d.open_flags > 0);
  const toCheck = active.filter((d) => REVIEWABLE.has(d.status) && d.open_flags === 0);
  const reading = active.filter((d) => IN_PROGRESS.has(d.status));
  const missing = app.checklist.filter((c) => c.required && c.state === "missing");
  const mismatches = app.checks.filter((c) => c.severity === "error");
  const warnings = openWarnings(app);
  const rulesFailed = (app.eligibility?.rules ?? []).filter((r) => r.status === "fail");
  const scored = app.product.rating !== "none";
  const doc = (d: DocumentSummary): Target => ({ kind: "document", id: d.id });

  const items: (WorkItem | false)[] = [
    failed.length > 0 && {
      key: "failed",
      text: n(failed.length, "document can't be read", "documents can't be read"),
      action: "Fix the unreadable document",
      target: doc(failed[0]),
      blocks: true,
    },
    mismatches.length > 0 && {
      key: "mismatches",
      text: n(mismatches.length, "mismatch", "mismatches"),
      action: "Review the mismatches",
      target: { kind: "section", id: "checks" },
      blocks: false,
    },
    warnings.length > 0 && {
      key: "warnings",
      text:
        warnings.length === 1
          ? (WARNING_WORDS[warnings[0].rule] ?? "1 warning to settle")
          : `${warnings.length} warnings to settle`,
      action: "Review the warnings",
      target: { kind: "section", id: "checks" },
      blocks: false,
    },
    flagged.length > 0 && {
      key: "flagged",
      text: n(flagged.length, "document needs checking", "documents need checking"),
      action: "Check the flagged document",
      target: doc(flagged[0]),
      blocks: true,
    },
    missing.length > 0 && {
      key: "missing",
      text: n(missing.length, "required document missing", "required documents missing"),
      action: `Upload the ${missing[0].label.replace(/^[A-Z][a-z]/, (c) => c.toLowerCase())}`,
      target: { kind: "upload", requirement: missing[0].key },
      blocks: false,
    },
    toCheck.length > 0 && {
      key: "to-check",
      text: n(toCheck.length, "document to check", "documents to check"),
      action: "Check the next document",
      target: doc(toCheck[0]),
      blocks: true,
    },
    reading.length > 0 && {
      key: "reading",
      text: n(reading.length, "document being read", "documents being read"),
      action: "",
      target: null,
      blocks: true,
    },
    scored && !app.loan && {
      key: "loan",
      text: "loan details not entered",
      action: "Enter the loan details",
      target: { kind: "section", id: "repayment" },
      blocks: true,
    },
    rulesFailed.length > 0 && {
      key: "rules",
      text: n(rulesFailed.length, "lending rule failed", "lending rules failed"),
      action: "See the lending rules",
      target: { kind: "section", id: "repayment" },
      blocks: false,
    },
    app.rating?.risk === "high" && !isProvisional(app) && {
      key: "risk",
      text: "high repayment risk",
      action: "See the repayment rating",
      target: { kind: "section", id: "repayment" },
      blocks: false,
    },
  ];
  return items.filter((x): x is WorkItem => !!x);
}

/** "1 document can't be read, 2 mismatches, 2 documents need checking" */
export const workSummary = (items: WorkItem[]) => {
  const s = items.map((i) => i.text).join(", ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Go to an item: open its document, open the file picker for the missing one, or scroll to its section. */
export function goTo(target: Target, push: (href: string) => void, documentHref: (id: string) => string) {
  if (target.kind === "document") return push(documentHref(target.id));
  if (target.kind === "upload") return document.getElementById(`upload-${target.requirement}`)?.click();
  const el = document.getElementById(target.id);
  el?.scrollIntoView({ behavior: "smooth", block: "start" });
  el?.querySelector<HTMLElement>("input, button, summary")?.focus({ preventScroll: true });
}
