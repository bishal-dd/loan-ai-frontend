"use client";

import { Check } from "lucide-react";
import { formatNu } from "@/src/lib/format";
import { useDocumentsFields } from "@/src/features/documents/hooks/useDocumentsFields";
import {
  AMOUNT_FIELDS,
  docLabel,
  FIELD_LABELS,
  isUsable,
  type DocType,
  type DocumentOut,
  type DocumentSummary,
} from "@/src/features/documents/types/document";

const SUMMARY_FIELDS = [
  "full_name",
  "cid_no",
  "employer",
  "designation",
  "net_salary",
  "gross_salary",
  "month",
  "business_name",
  "business_activity",
  "expiry_date",
];
// The applicant's own papers. A guarantor's, the land's owner (often a parent) and the account name on a
// bank statement (often the business) are someone else's names, checked in "Do the documents agree?".
const ABOUT_APPLICANT = new Set<DocType>(["cid_card", "payslip", "salary_certificate", "trade_licence"]);

/** Applicant at a glance: the facts a loan officer needs, and whether the documents agree on them. */
export function ApplicantSummary({ docs }: { docs: DocumentSummary[] }) {
  // Only documents the model has finished reading (and that weren't rejected or failed) have fields.
  const usable = docs.filter((d) => isUsable(d) && d.role === "applicant" && ABOUT_APPLICANT.has(d.doc_type));
  const read = useDocumentsFields(usable.map((d) => d.id));

  if (usable.length === 0) return null;

  return (
    <section className="card" aria-labelledby="summary-heading">
      <div className="border-b border-border px-5 py-4">
        <h2 id="summary-heading" className="font-semibold">
          Applicant at a glance
        </h2>
        <p className="text-sm text-text-2">What the documents say, and whether they agree.</p>
      </div>
      <dl className="grid sm:grid-cols-2">
        {SUMMARY_FIELDS.map((name) => {
          const values = read
            .map((d) => ({ doc: d, value: d.fields.find((f) => f.name === name)?.final_value ?? null }))
            .filter((v): v is { doc: DocumentOut; value: string } => !!v.value);
          if (values.length === 0) return null;
          const same = (s: string) => s.trim().toLowerCase();
          const agree = values.every((v) => same(v.value) === same(values[0].value));
          const show = (v: string) => (AMOUNT_FIELDS.has(name) ? (formatNu(v) ?? v) : v);
          return (
            <div key={name} className="border-b border-border px-5 py-3 sm:odd:border-r">
              <dt className="text-xs text-text-3">{FIELD_LABELS[name] ?? name}</dt>
              {agree ? (
                <dd className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="font-medium">{show(values[0].value)}</span>
                  {values.length > 1 && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-ok">
                      <Check className="h-3.5 w-3.5" />
                      Same on {values.length} documents
                    </span>
                  )}
                </dd>
              ) : (
                <dd className="mt-1 space-y-1">
                  {values.map((v) => (
                    <p key={v.doc.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-bad">{show(v.value)}</span>
                      <span className="text-xs text-text-3">{docLabel(v.doc)}</span>
                    </p>
                  ))}
                </dd>
              )}
            </div>
          );
        })}
      </dl>
    </section>
  );
}
