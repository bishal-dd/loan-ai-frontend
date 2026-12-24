"use client";

import { useState } from "react";
import { formatDateTime, nu } from "@/src/lib/format";
import { FIELD_LABELS } from "@/src/features/documents/types/document";
import { useAudit } from "../hooks/useAudit";

const ACTIONS: Record<string, string> = {
  "application.created": "Started the application",
  "application.approved": "Approved the application",
  "application.rejected": "Rejected the application",
  "application.returned": "Returned the application to the applicant",
  "application.reopened": "Reopened the application",
  "application.updated": "Changed the application details",
  "application.exported": "Downloaded the application",
  "document.uploaded": "Uploaded a document",
  "document.processed": "Finished reading a document",
  "document.failed": "Could not read a document",
  "document.reprocess": "Asked the model to read a document again",
  "document.approved": "Approved a document",
  "document.rejected": "Rejected a document",
  "document.reopened": "Reopened a document",
  "field.corrected": "Corrected a field",
  "loan.updated": "Entered the loan details",
  "rating.summarised": "Asked DeepSeek to explain the repayment rating",
  "flag.resolved": "Marked a flag as checked",
};

/**
 * Activity history: every recorded action on the application, newest first, who did it and when.
 * A quiet secondary section; the latest few show, the rest on request.
 */
export function AuditTrail({ applicationId }: { applicationId: string }) {
  const [all, setAll] = useState(false);
  const { data: rows, error, refetch } = useAudit(applicationId, true);
  const newest = rows ? [...rows].reverse() : [];
  const shown = all ? newest : newest.slice(0, 6);

  return (
    <section aria-labelledby="activity-heading" className="pt-2">
      <h2 id="activity-heading" className="px-1 text-data font-semibold text-ink-2">
        Activity
      </h2>
      <div className="mt-1.5 text-data">
        {error ? (
          <p className="px-1 text-ink-2">
            The activity couldn&apos;t be loaded.{" "}
            <button type="button" onClick={() => refetch()} className="text-accent underline underline-offset-2">
              Try again
            </button>
          </p>
        ) : !rows ? (
          <p className="px-1 text-ink-3" role="status">
            Loading the activity…
          </p>
        ) : rows.length === 0 ? (
          <p className="px-1 text-ink-3">Nothing recorded yet.</p>
        ) : (
          <>
            <ol className="divide-y divide-line border-y border-line">
              {shown.map((r, i) => (
                <li key={i} className="grid grid-cols-[9.5rem_minmax(0,1fr)] gap-3 px-1 py-1.5">
                  <time dateTime={r.at} className="tabular-nums text-ink-3">
                    {formatDateTime(r.at)}
                  </time>
                  <div className="min-w-0">
                    <p className="text-ink-2">
                      <span className="text-ink">{r.actor === "system" ? "System" : r.actor}</span>{" "}
                      {(ACTIONS[r.action] ?? r.action).replace(/^./, (c) => c.toLowerCase())}
                    </p>
                    {r.details && <AuditDetails details={r.details} />}
                  </div>
                </li>
              ))}
            </ol>
            {newest.length > 6 && (
              <button
                type="button"
                onClick={() => setAll((v) => !v)}
                className="mt-1.5 px-1 text-xs font-medium text-accent underline-offset-2 hover:underline"
              >
                {all ? "Show the latest only" : `Show all ${newest.length}`}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** The few details worth showing a person: notes, reasons, corrected values. */
function AuditDetails({ details }: { details: Record<string, unknown> }) {
  const d = details as Record<string, string | null | undefined>;
  const parts: string[] = [];
  if (d.filename) parts.push(`${d.filename}`);
  if (d.field && "to" in d) parts.push(`${FIELD_LABELS[d.field] ?? d.field}: “${d.from ?? "empty"}” changed to “${d.to ?? "empty"}”`);
  else if (d.field && d.message) parts.push(`${FIELD_LABELS[d.field] ?? d.field}: ${d.message}`);
  if (typeof details.amount === "number")
    parts.push(`${nu(details.amount)} over ${Number(details.tenure_months) / 12} years at ${details.annual_rate}%`);
  if (typeof details.score === "number") parts.push(`Repayment rating ${details.score}/100, ${d.risk} risk`);
  else if (d.eligibility) parts.push(`Eligibility: ${String(d.eligibility).replace("_", " ")}`);
  if (d.override_reason) parts.push(`Reason: ${d.override_reason}`);
  if (d.reason) parts.push(`Reason: ${d.reason}`);
  if (d.why) parts.push(String(d.why));
  if (d.note) parts.push(`Note: ${d.note}`);
  // Technical errors (service addresses, stack details) are for IT, not the loan file: the document page has them.
  if (!parts.length) return null;
  return <p className="text-xs text-ink-3 [overflow-wrap:anywhere]">{parts.join(". ")}</p>;
}
