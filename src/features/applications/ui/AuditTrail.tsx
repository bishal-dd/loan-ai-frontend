"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { formatTime } from "@/src/lib/format";
import { FIELD_LABELS } from "@/src/features/documents/types/document";
import { useAudit } from "../hooks/useAudit";

const ACTIONS: Record<string, string> = {
  "application.created": "Started the application",
  "application.approved": "Approved the application",
  "application.exported": "Downloaded the application",
  "document.uploaded": "Uploaded a document",
  "document.processed": "Model finished reading a document",
  "document.failed": "Model could not read a document",
  "document.reprocess": "Asked the model to read a document again",
  "document.approved": "Approved a document",
  "document.rejected": "Rejected a document",
  "document.reopened": "Reopened a document",
  "field.corrected": "Corrected a field",
  "loan.updated": "Entered the loan details",
  "rating.summarised": "DeepSeek explained the repayment rating",
  "flag.resolved": "Marked a flagged value as fine",
};

/** Every action on the application, who did it and when. Loaded when opened. */
export function AuditTrail({ applicationId }: { applicationId: string }) {
  const [open, setOpen] = useState(false);
  const { data: rows, error } = useAudit(applicationId, open);

  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)} className="card group">
      <summary className="flex list-none items-center justify-between px-5 py-4">
        <span>
          <span className="block font-semibold">Audit trail</span>
          <span className="block text-sm text-text-2">Every action, who did it and when</span>
        </span>
        <ChevronRight aria-hidden className="h-4 w-4 text-text-3 transition-transform group-open:rotate-90" />
      </summary>
      <div className="border-t border-border px-5 py-4 text-sm">
        {error ? (
          <p className="text-bad">{error.message}</p>
        ) : !rows ? (
          <p className="text-text-3">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="text-text-3">Nothing recorded yet.</p>
        ) : (
          <ol className="relative space-y-3 border-l border-border pl-4">
            {[...rows].reverse().map((r, i) => (
              <li key={i} className="relative">
                <span aria-hidden className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full border-2 border-surface bg-primary" />
                <p className="text-text">
                  <span className="font-medium">{r.actor}</span>{" "}
                  <span className="text-text-2">{(ACTIONS[r.action] ?? r.action).replace(/^./, (c) => c.toLowerCase())}</span>
                </p>
                {r.details && <AuditDetails details={r.details} />}
                <p className="text-xs text-text-3">{formatTime(r.at)}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </details>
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
    parts.push(`Nu. ${details.amount.toLocaleString("en-IN")} over ${Number(details.tenure_months) / 12} years at ${details.annual_rate}%`);
  if (typeof details.score === "number") parts.push(`Repayment rating ${details.score}/100, ${d.risk} risk`);
  else if (d.eligibility) parts.push(`Eligibility: ${String(d.eligibility).replace("_", " ")}`);
  if (d.override_reason) parts.push(`Reason: ${d.override_reason}`);
  if (d.note) parts.push(`Note: ${d.note}`);
  if (d.error) parts.push(String(d.error));
  if (!parts.length) return null;
  return <p className="text-xs text-text-2">{parts.join(". ")}</p>;
}
