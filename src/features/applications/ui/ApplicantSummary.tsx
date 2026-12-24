"use client";

import { Check, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/src/components/ledger";
import { displayValue, mask, MASKED } from "@/src/features/documents/fields";
import { useDocumentsFields } from "@/src/features/documents/hooks/useDocumentsFields";
import {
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
  const [revealed, setRevealed] = useState(false); // ID numbers stay masked until the officer chooses to see them

  if (usable.length === 0) return null;

  return (
    <section className="card" aria-labelledby="summary-heading">
      <div className="flex items-baseline justify-between gap-3 border-b border-border px-4 py-3">
        <h2 id="summary-heading" className="text-title font-semibold">
          Applicant at a glance
        </h2>
        <p className="text-data text-text-2">What the documents say, and whether they agree</p>
      </div>
      <dl className="grid sm:grid-cols-2">
        {SUMMARY_FIELDS.map((name) => {
          const values = read
            .map((d) => ({ doc: d, value: d.fields.find((f) => f.name === name)?.final_value ?? null }))
            .filter((v): v is { doc: DocumentOut; value: string } => !!v.value);
          if (values.length === 0) return null;
          const same = (s: string) => s.trim().toLowerCase();
          const agree = values.every((v) => same(v.value) === same(values[0].value));
          const hidden = MASKED.has(name) && !revealed;
          // Same formats as the review screen: Nu. 56,000, Nov 2026, 9 Jul 1991; ID numbers masked.
          const show = (v: string) => (hidden ? mask(v) : displayValue(name, v));
          return (
            <div key={name} className="border-b border-border px-4 py-2 text-data sm:odd:border-r">
              <dt className="text-xs text-text-3">{FIELD_LABELS[name] ?? name}</dt>
              {agree ? (
                <dd className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 font-medium tabular-nums">
                    {show(values[0].value)}
                    {MASKED.has(name) && (
                      <IconButton
                        label={revealed ? "Hide ID numbers" : "Show ID numbers"}
                        onClick={() => setRevealed((r) => !r)}
                        className="-my-1 h-6 w-6"
                      >
                        {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </IconButton>
                    )}
                  </span>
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
