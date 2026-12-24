"use client";

import { Check, CircleAlert, Eye, EyeOff, Minus, X } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/src/components/ledger";
import { cn } from "@/src/lib/cn";
import { keepAmounts } from "@/src/lib/format";
import { displayValue, mask, MASKED } from "@/src/features/documents/fields";
import { useDocumentsFields } from "@/src/features/documents/hooks/useDocumentsFields";
import {
  docLabel,
  FIELD_LABELS,
  isUsable,
  type DocType,
  type DocumentOut,
} from "@/src/features/documents/types/document";
import type {
  Application,
  Check as CheckResult,
  ChecklistItem,
} from "../types/application";
import { openWarnings } from "../work";

/** The applicant's own papers. A guarantor's, the land owner's and a bank statement's names are checked below. */
const ABOUT_APPLICANT = new Set<DocType>([
  "cid_card",
  "payslip",
  "salary_certificate",
  "trade_licence",
]);

/** The facts compared across the applicant's documents, and the backend check that covers each. */
const FACTS: { field: string; check?: string }[] = [
  { field: "full_name", check: "same_name" },
  { field: "cid_no", check: "same_cid" },
  { field: "employer", check: "same_employer" },
  { field: "designation" },
  { field: "net_salary", check: "same_salary" },
  { field: "gross_salary", check: "same_salary" },
  { field: "month" },
  { field: "business_name" },
  { field: "business_activity" },
  { field: "expiry_date" },
];
const FACT_CHECKS = new Set(FACTS.map((f) => f.check).filter(Boolean));

/** Which checklist documents each check needs, to say why it can't run. */
const NEEDS: Record<string, { who: ChecklistItem["who"]; types: DocType[] }> = {
  same_cid: {
    who: "applicant",
    types: ["cid_card", "payslip", "salary_certificate", "trade_licence"],
  },
  same_name: {
    who: "applicant",
    types: ["cid_card", "payslip", "salary_certificate", "trade_licence"],
  },
  same_employer: { who: "applicant", types: ["payslip", "salary_certificate"] },
  same_salary: { who: "applicant", types: ["payslip", "salary_certificate"] },
  guarantor: { who: "guarantor", types: ["cid_card", "payslip"] },
  licence_owner: { who: "business", types: ["trade_licence"] },
  lagthram_owner: { who: "property", types: ["lagthram"] },
  statement_holder: { who: "applicant", types: ["bank_statement"] },
};

/**
 * "Do the documents agree?": one section for what the documents say and whether they say the same thing.
 * The facts table shows each value once, with "Same on 3 documents" or the conflicting values side by side;
 * the remaining checks (guarantor, land, licence, statement, required documents) are one line each.
 * A check that can't run says why ("Can't compare: service letter unreadable"); "Doesn't apply" only when it
 * truly doesn't. CID numbers are masked until the officer shows them.
 */
export function ChecksPanel({ app }: { app: Application }) {
  const [revealed, setRevealed] = useState(false);
  // Only documents the system reads feed these comparisons; a missing officer-checked one (an NOC, a
  // quotation) doesn't stop them, and its absence is listed in Documents and in "Every required document".
  const missing = app.checklist.filter(
    (c) => c.required && c.ai_reads && c.state === "missing",
  ).length;
  const problems = app.checks.filter((c) => c.severity === "error").length;
  const collapsed = missing > 0 && problems === 0 && openWarnings(app).length === 0;
  const hideIds = (s: string) =>
    revealed ? s : s.replace(/\b\d{11}\b/g, (m) => mask(m));

  const usable = app.documents.filter(
    (d) =>
      isUsable(d) && d.role === "applicant" && ABOUT_APPLICANT.has(d.doc_type),
  );
  const read = useDocumentsFields(collapsed ? [] : usable.map((d) => d.id));
  const checks = new Map(app.check_list.map((c) => [c.key, c]));
  const found = (key: string) =>
    app.checks.filter((x) => checks.get(key)?.rules.includes(x.rule));
  const others = app.check_list.filter((c) => !FACT_CHECKS.has(c.key));

  return (
    <section
      id="checks"
      aria-labelledby="checks-heading"
      className="scroll-mt-16 rounded-panel border border-line bg-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3">
        <h2 id="checks-heading" className="text-title font-semibold text-ink">
          Do the documents agree?
        </h2>
        <div className="flex items-center gap-2">
          <p
            className={cn(
              "text-data",
              problems ? "font-medium text-neg" : "text-ink-2",
            )}
          >
            {collapsed && (app.status === "approved" || app.status === "rejected")
              ? `Not run: ${missing === 1 ? "a document it compares was" : `${missing} of the documents it compares were`} not provided`
              : collapsed
                ? `Starts when ${missing === 1 ? "1 more document it compares is" : `${missing} more documents it compares are`} uploaded`
                : problems
                  ? `${problems} mismatch${problems > 1 ? "es" : ""}`
                  : "What the documents say, compared with each other"}
          </p>
          {!collapsed && (
            <IconButton
              label={revealed ? "Hide ID numbers" : "Show ID numbers"}
              onClick={() => setRevealed((r) => !r)}
              className="h-7 w-7"
            >
              {revealed ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </IconButton>
          )}
        </div>
      </div>

      {!collapsed && (
        <>
          <table className="w-full border-t border-line text-data max-sm:block sm:table-fixed">
            <caption className="sr-only">
              Facts from the applicant&apos;s documents
            </caption>
            <colgroup className="max-sm:hidden">
              <col className="w-[24%]" />
              <col className="w-[38%]" />
              <col />
            </colgroup>
            <tbody className="divide-y divide-line max-sm:block">
              {FACTS.map(({ field, check }) => (
                <FactRow
                  key={field}
                  field={field}
                  docs={read}
                  revealed={revealed}
                  flagged={check ? found(check).length > 0 : false}
                  cantRun={
                    check && !checks.get(check)?.applies
                      ? blockers(app, check)
                      : []
                  }
                />
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-line border-t border-line">
            {others.map((c) => (
              <CheckRow
                key={c.key}
                label={c.label}
                found={found(c.key)}
                ran={c.applies || found(c.key).length > 0}
                cantRun={c.applies ? [] : blockers(app, c.key)}
                countOnly={c.key === "documents_provided"}
                hideIds={hideIds}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Why a check can't run: its documents are missing, unreadable or still being read. Empty = it doesn't apply. */
function blockers(app: Application, key: string): string[] {
  const need = NEEDS[key];
  if (!need) return [];
  const failed = new Set(
    app.documents.filter((d) => d.status === "failed").map((d) => d.id),
  );
  const why = (c: ChecklistItem) =>
    c.state === "missing"
      ? "missing"
      : c.state === "reading"
        ? "being read"
        : // "problem" covers open flags too; only a document that couldn't be read stops a comparison
          c.state === "problem" && c.document_ids.some((id) => failed.has(id))
          ? "unreadable"
          : null;
  return app.checklist
    .filter((c) => c.required && need.types.includes(c.doc_type))
    .filter((c) =>
      need.who === "applicant" ? c.who === "applicant" : c.who === need.who,
    )
    .flatMap((c) => {
      const w = why(c);
      return w
        ? [`${c.label.replace(/^[A-Z][a-z]/, (x) => x.toLowerCase())} ${w}`]
        : [];
    });
}

function FactRow({
  field,
  docs,
  revealed,
  flagged,
  cantRun,
}: {
  field: string;
  docs: DocumentOut[];
  revealed: boolean;
  flagged: boolean;
  cantRun: string[];
}) {
  const values = docs
    .map((d) => ({
      doc: d,
      value: d.fields.find((f) => f.name === field)?.final_value ?? null,
    }))
    .filter((v): v is { doc: DocumentOut; value: string } => !!v.value);
  if (values.length === 0) return null;
  const show = (v: string) =>
    MASKED.has(field) && !revealed ? mask(v) : displayValue(field, v);
  const same = (s: string) => s.trim().toLowerCase();
  // ID numbers, amounts and dates stay on one line; names and employers may wrap
  const keepWhole = MASKED.has(field) || /salary|deductions|credits|balance|month|date|dob/.test(field);
  const agree = values.every((v) => same(v.value) === same(values[0].value));

  return (
    <tr className="max-sm:block max-sm:py-1.5">
      <th
        scope="row"
        className="px-4 py-1.5 text-left align-top font-normal text-ink-2 max-sm:block max-sm:py-0"
      >
        {FIELD_LABELS[field] ?? field}
      </th>
      <td className="px-2 py-1.5 align-top max-sm:block max-sm:px-4 max-sm:py-0">
        {agree ? (
          <span
            className={cn(
              "font-medium tabular-nums text-ink",
              keepWhole ? "whitespace-nowrap" : "[overflow-wrap:anywhere]",
            )}
          >
            {show(values[0].value)}
          </span>
        ) : (
          <ul className="space-y-0.5">
            {values.map((v) => (
              <li key={v.doc.id} className="flex justify-between gap-2">
                <span
                  className={cn(
                    "font-medium tabular-nums text-neg",
                    keepWhole ? "whitespace-nowrap" : "[overflow-wrap:anywhere]",
                  )}
                >
                  {show(v.value)}
                </span>
                <span className="shrink-0 text-xs text-ink-3">
                  {docLabel(v.doc)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </td>
      <td className="px-4 py-1.5 align-top max-sm:block max-sm:py-0">
        {!agree ? (
          <span className="flex items-start gap-1.5 text-neg">
            <X
              aria-hidden
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={2.5}
            />
            {flagged
              ? "Mismatch between documents"
              : "Different on these documents"}
          </span>
        ) : values.length > 1 ? (
          <span className="flex items-start gap-1.5 text-ink-2">
            <Check
              aria-hidden
              className="mt-0.5 h-4 w-4 shrink-0 text-pos"
              strokeWidth={2.5}
            />
            Same on {values.length} documents
          </span>
        ) : cantRun.length > 0 ? (
          <span className="flex items-start gap-1.5 text-caution">
            <CircleAlert
              aria-hidden
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={2.5}
            />
            Can&apos;t compare: {cantRun.join(", ")}
          </span>
        ) : (
          <span className="text-ink-3">
            Only on the {docLabel(values[0].doc).toLowerCase()}
          </span>
        )}
      </td>
    </tr>
  );
}

const MARK = {
  ok: { Icon: Check, cls: "text-pos" },
  warn: { Icon: CircleAlert, cls: "text-caution" },
  bad: { Icon: X, cls: "text-neg" },
  idle: { Icon: Minus, cls: "text-ink-3" },
};

function CheckRow({
  label,
  found,
  ran,
  cantRun,
  countOnly,
  hideIds,
}: {
  label: string;
  found: CheckResult[];
  ran: boolean;
  cantRun: string[];
  /** "Every required document": a count, not the names (those are listed once, in Documents). */
  countOnly: boolean;
  hideIds: (s: string) => string;
}) {
  const blocked = !ran && cantRun.length > 0;
  const settled = found.filter((c) => c.settled_by);
  found = found.filter((c) => !c.settled_by);
  const worst = found.some((c) => c.severity === "error")
    ? "bad"
    : found.length || blocked
      ? "warn"
      : ran
        ? "ok"
        : "idle";
  const mark = MARK[worst];
  const result =
    countOnly && found.length > 0
      ? `${found.length} required document${found.length === 1 ? "" : "s"} missing or unreadable`
      : found.length
        ? found.map((c) => keepAmounts(hideIds(c.message))).join(". ")
        : blocked
          ? `Can't compare: ${cantRun.join(", ")}`
          : settled.length
            ? `Settled: ${settled.map((c) => c.settled_by).join(", ")}`
            : ran
              ? countOnly
                ? "Complete"
                : "Agrees"
              : "Doesn't apply";
  return (
    <li className="grid grid-cols-[1rem_minmax(0,1fr)] items-start gap-x-2.5 px-4 py-1.5 text-data sm:grid-cols-[1rem_minmax(0,2fr)_minmax(0,3fr)]">
      <mark.Icon
        aria-hidden
        className={cn("mt-0.5 h-4 w-4", mark.cls)}
        strokeWidth={2.5}
      />
      <span className="text-ink">{label}</span>
      <span
        className={cn(
          "max-sm:col-start-2",
          worst === "bad"
            ? "text-neg"
            : worst === "warn"
              ? "text-caution"
              : "text-ink-3",
        )}
      >
        <span className="sr-only">
          {worst === "bad" ? "Problem: " : worst === "warn" ? "Check: " : ""}
        </span>
        {result}
      </span>
    </li>
  );
}
