"use client";

import { Check, Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/src/lib/api-client";
import { formatTime } from "@/src/lib/format";
import type { Run } from "@/src/features/shared/hooks/useAction";
import { downloadExport } from "../api/applications";
import { useApproveApplication } from "../hooks/useApproveApplication";
import type { Application } from "../types/application";

/** The officer's sign-off. Open problems don't block it, but need a reason for the audit trail. */
export function ApprovePanel({ app, run }: { app: Application; run: Run }) {
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const approval = useApproveApplication(app.id);

  const active = app.documents.filter((d) => d.status !== "rejected");
  const undecided = active.filter((d) => d.status !== "approved");
  const docsDone = active.length > 0 && undecided.length === 0;
  const errors = app.checks.filter((c) => c.severity === "error");
  const failed = (app.eligibility?.rules ?? []).filter((r) => r.status === "fail");
  const highRisk = app.rating?.risk === "high";
  const problems = [
    ...errors.map((c) => c.message),
    ...failed.map((r) => `Fails a lending rule: ${r.message}`),
    ...(highRisk && app.rating ? [`High repayment risk (score ${app.rating.score}/100)`] : []),
  ];
  const ready = docsDone && !!app.loan;
  const hint =
    app.documents.length === 0
      ? "Upload the applicant's documents to begin."
      : active.length === 0
        ? "Every document was rejected."
        : undecided.length > 0
          ? `Check and approve each document first (${undecided.length} left).`
          : !app.loan
            ? "Enter the loan details to rate repayment ability."
            : problems.length > 0
              ? "There are open problems. You can still approve, with a reason."
              : `Documents verified. Repayment risk: ${app.rating?.risk ?? "not rated"}.`;

  useEffect(() => {
    if (confirming) dialog.current?.showModal();
    else dialog.current?.close();
  }, [confirming]);

  async function approve(overrideReason?: string) {
    const body = { note: note.trim() || undefined, override_reason: overrideReason };
    let needsReason = false;
    const ok = await run(async () => {
      try {
        await approval.mutateAsync(body);
      } catch (e) {
        // 409 + open problems: let the officer approve anyway, with a reason for the audit log.
        if (!overrideReason && e instanceof ApiError && e.status === 409 && problems.length > 0) {
          needsReason = true;
          return;
        }
        throw e;
      }
    });
    if (needsReason) setConfirming(true);
    else if (ok) setConfirming(false);
  }

  return (
    <section className="card px-5 py-4" aria-labelledby="decision-heading">
      <h2 id="decision-heading" className="font-semibold">
        Your decision
      </h2>
      <p className="mt-0.5 text-sm text-text-2">{hint}</p>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note for the loan file (optional)"
        aria-label="Note for the loan file"
        disabled={!ready}
        rows={2}
        className="input mt-3 resize-none"
      />
      <button onClick={() => approve()} disabled={!ready || approval.isPending} className="btn-approve mt-3 w-full py-2.5">
        <Check className="h-4 w-4" />
        Approve application
      </button>

      <dialog
        ref={dialog}
        onClose={() => setConfirming(false)}
        className="m-auto w-full max-w-lg rounded-xl border border-border p-0 shadow-xl backdrop:bg-text/40"
      >
        <form
          method="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim()) approve(reason.trim());
          }}
          className="space-y-4 p-6 text-sm"
        >
          <div>
            <h3 className="text-lg font-semibold">Approve despite these problems?</h3>
            <p className="mt-1 text-text-2">These are still open:</p>
          </div>
          <ul className="space-y-1.5 rounded-lg border border-bad-line bg-bad-soft p-3 text-bad">
            {problems.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
          <label className="block space-y-1.5">
            <span className="font-medium">Why is it safe to approve? This is saved in the audit trail.</span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              required
              autoFocus
              className="input"
              placeholder="e.g. A guarantor with a steady salary has been added to the loan."
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirming(false)} className="btn-quiet">
              Cancel
            </button>
            <button disabled={!reason.trim() || approval.isPending} className="btn-danger">
              Approve with this reason
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}

export function ApprovedPanel({ app }: { app: Application }) {
  return (
    <section className="rounded-xl border border-ok-line bg-ok-soft px-5 py-4 text-sm">
      <h2 className="flex items-center gap-2 font-semibold text-ok">
        <Check className="h-4 w-4" />
        Application approved
      </h2>
      <p className="mt-1 text-text-2">
        Signed off by <span className="font-medium text-text">{app.approved_by}</span> on {formatTime(app.approved_at)}.
      </p>
      {app.decision_note && <p className="mt-2 border-l-2 border-ok-line pl-3 text-text-2">{app.decision_note}</p>}
    </section>
  );
}

export function ExportButtons({ app, run }: { app: Application; run: Run }) {
  const save = (format: "json" | "csv") => run(() => downloadExport(app, format));
  return (
    <div className="flex items-center gap-2">
      <button onClick={() => save("csv")} className="btn-primary">
        <Download className="h-4 w-4" />
        Download for Excel
      </button>
      <button onClick={() => save("json")} className="btn-quiet">
        Download JSON
      </button>
    </div>
  );
}
