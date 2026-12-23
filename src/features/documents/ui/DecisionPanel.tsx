"use client";

import { useState } from "react";
import { cn } from "@/src/lib/cn";
import { formatTime } from "@/src/lib/format";
import type { DocumentOut } from "../types/document";

/** Approve or reject one document; once decided, who decided and a way to reopen it. */
export function DecisionPanel({
  doc,
  editable,
  canReopen,
  openErrors,
  onApprove,
  onReject,
  onReopen,
}: {
  doc: DocumentOut;
  editable: boolean;
  canReopen: boolean;
  openErrors: number;
  onApprove: (note?: string) => Promise<boolean>;
  onReject: (note: string) => Promise<boolean>;
  onReopen: () => Promise<boolean>;
}) {
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<boolean>) => {
    setBusy(true);
    if (await fn()) {
      setNote("");
      setRejecting(false);
    }
    setBusy(false);
  };

  if (doc.status === "approved" || doc.status === "rejected") {
    const approved = doc.status === "approved";
    return (
      <section className={cn("rounded-xl border px-5 py-4 text-sm", approved ? "border-ok-line bg-ok-soft" : "border-border bg-subtle")}>
        <p className={cn("font-semibold", approved ? "text-ok" : "text-text-2")}>
          {approved ? "Document approved" : "Document rejected"}
        </p>
        <p className="mt-0.5 text-text-2">
          By <span className="font-medium text-text">{doc.reviewed_by}</span>
          {doc.reviewed_at && (
            <> on {formatTime(doc.reviewed_at)}</>
          )}
        </p>
        {doc.review_note && <p className="mt-2 border-l-2 border-border-strong pl-3 text-text-2">{doc.review_note}</p>}
        {canReopen && (
          <button onClick={() => run(onReopen)} disabled={busy} className="btn-quiet mt-3">
            Reopen to make changes
          </button>
        )}
      </section>
    );
  }

  if (!editable) return null;

  return (
    <section className="card px-5 py-4" aria-labelledby="doc-decision">
      <h2 id="doc-decision" className="font-semibold">
        Your decision
      </h2>
      <p className="mt-0.5 text-xs text-text-3">
        {openErrors > 0
          ? `Correct or confirm ${openErrors} flagged value${openErrors > 1 ? "s" : ""} before approving. Yellow notes don't block.`
          : "Everything checks out. Approve, or reject with a reason."}
      </p>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder={rejecting ? "Why are you rejecting it? (required)" : "Note (optional)"}
        className={cn("input mt-3 resize-none", rejecting && "border-bad-line")}
      />
      {rejecting ? (
        <div className="mt-2 flex gap-2">
          <button onClick={() => run(() => onReject(note.trim()))} disabled={busy || !note.trim()} className="btn-danger flex-1">
            Reject document
          </button>
          <button onClick={() => setRejecting(false)} className="btn-quiet">
            Cancel
          </button>
        </div>
      ) : (
        <div className="mt-2 flex gap-2">
          <button
            onClick={() => run(() => onApprove(note.trim() || undefined))}
            disabled={busy || openErrors > 0}
            className="btn-approve flex-1"
          >
            Approve document
          </button>
          <button onClick={() => setRejecting(true)} className="btn-quiet">
            Reject
          </button>
        </div>
      )}
    </section>
  );
}
