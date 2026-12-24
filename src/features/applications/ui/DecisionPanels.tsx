"use client";

import { Check, CircleAlert, Download, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Modal } from "@/src/components/ledger";
import { routes } from "@/src/config/routes";
import { ApiError } from "@/src/lib/api-client";
import { cn } from "@/src/lib/cn";
import { formatDateTime, tidy } from "@/src/lib/format";
import { RISK } from "@/src/features/repayment/risk";
import type { Run } from "@/src/features/shared/hooks/useAction";
import { downloadExport } from "../api/applications";
import { useApproveApplication } from "../hooks/useApproveApplication";
import { useDecideApplication } from "../hooks/useDecideApplication";
import type { Application } from "../types/application";
import { goTo, isProvisional, openWarnings, workItems } from "../work";

/**
 * The officer's sign-off, kept in view beside the application. It lists what still stands in the way (the same
 * list as the header), gives the repayment rating in one line, and holds the decision.
 * The Approve button is solid navy only when nothing is left; with open problems the officer can still approve,
 * but must give a reason (saved in the audit trail).
 */
export function ApprovePanel({ app, run }: { app: Application; run: Run }) {
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const approval = useApproveApplication(app.id);
  const router = useRouter();

  const items = workItems(app);
  const blocking = items.filter((i) => i.blocks);
  const problems = items.filter((i) => !i.blocks);
  const canApprove = blocking.length === 0;
  const clear = items.length === 0;
  const errors = app.checks.filter((c) => c.severity === "error");
  const failed = (app.eligibility?.rules ?? []).filter((r) => r.status === "fail");
  // What the officer is asked to accept when approving with problems open (shown in the dialog).
  // Each open item keeps its own colour, as everywhere else: red for real problems, amber for things to settle.
  const up = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
  const reasons: { text: string; red: boolean }[] = [
    ...errors.map((c) => ({ text: c.message, red: true })),
    ...failed.map((r) => ({ text: `Fails a lending rule: ${r.message}`, red: true })),
    ...problems.filter((p) => p.key === "risk").map((p) => ({ text: up(p.text), red: true })),
    ...openWarnings(app).map((c) => ({ text: c.message, red: false })),
    ...problems.filter((p) => p.key === "missing").map((p) => ({ text: up(p.text), red: false })),
  ];

  async function approve(overrideReason?: string) {
    const body = { note: note.trim() || undefined, override_reason: overrideReason };
    let needsReason = false;
    const ok = await run(async () => {
      try {
        await approval.mutateAsync(body);
      } catch (e) {
        // 409 + open problems: let the officer approve anyway, with a reason for the audit log.
        if (!overrideReason && e instanceof ApiError && e.status === 409) {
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
    <section aria-labelledby="decision-heading" className="rounded-panel border border-line bg-panel">
      <h2 id="decision-heading" className="border-b border-line px-4 py-3 text-title font-semibold text-ink">
        Your decision
      </h2>
      <div className="space-y-3 px-4 py-3 text-data">
        {items.length > 0 ? (
          <div>
            <p className="font-medium text-ink">{canApprove ? "Open before approving" : "Still to do"}</p>
            <ul className="mt-1 space-y-1">
              {items.map((i) => (
                <li key={i.key} className="flex items-baseline justify-between gap-2">
                  <span className={cn(SERIOUS.has(i.key) ? "text-neg" : "text-ink-2")}>
                    {i.text.replace(/^./, (c) => c.toUpperCase())}
                  </span>
                  {i.target && (
                    <button
                      type="button"
                      onClick={() => goTo(i.target!, router.push, routes.document)}
                      className="shrink-0 rounded-ctl text-xs font-medium text-accent underline-offset-2 hover:underline"
                    >
                      Go
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-ink-2">Every document is approved and nothing is open.</p>
        )}

        <RatingLine app={app} />

        <label className="block space-y-1">
          <span className="text-xs text-ink-3">Note for the loan file (optional)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={!canApprove}
            rows={2}
            className="l-textarea"
          />
        </label>
        <Button
          variant={clear ? "primary" : "secondary"}
          onClick={() => approve()}
          disabled={!canApprove}
          loading={approval.isPending}
          className="w-full"
        >
          <Check aria-hidden className="h-4 w-4" />
          {canApprove && !clear ? "Approve with a reason…" : "Approve application"}
        </Button>
        {!canApprove && <p className="text-xs text-ink-3">Available when the items above are done.</p>}
        <OtherDecisions app={app} run={run} />
      </div>

      <Modal
        open={confirming}
        title="Approve despite open problems?"
        onClose={() => setConfirming(false)}
        footer={
          <>
            <Button onClick={() => setConfirming(false)}>Cancel</Button>
            <Button
              variant="primary"
              loading={approval.isPending}
              disabled={!reason.trim()}
              onClick={() => reason.trim() && approve(reason.trim())}
            >
              Approve with this reason
            </Button>
          </>
        }
      >
        <p>The application is approved, and these stay recorded as open, with your reason:</p>
        <ul className="space-y-1 rounded-panel border border-line bg-page px-3 py-2">
          {reasons.map((m, i) => (
            <li key={i} className={cn("flex items-start gap-1.5", m.red ? "text-neg" : "text-caution")}>
              {m.red ? (
                <X aria-hidden className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.5} />
              ) : (
                <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.5} />
              )}
              <span>
                <span className="sr-only">{m.red ? "Problem: " : "To settle: "}</span>
                {tidy(m.text)}
              </span>
            </li>
          ))}
        </ul>
        <label className="block space-y-1">
          <span className="font-medium text-ink">Why is it safe to approve? (required, saved in the audit trail)</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            className="l-textarea"
            placeholder="e.g. A guarantor with a steady salary has been added to the loan."
          />
        </label>
      </Modal>
    </section>
  );
}

/**
 * Return to the applicant, or reject. Both outlined (Approve is the decision the page works towards), both
 * confirmed in a dialog that says what will happen, both need a reason.
 */
function OtherDecisions({ app, run, canReturn = true }: { app: Application; run: Run; canReturn?: boolean }) {
  const [open, setOpen] = useState<"return" | "reject" | null>(null);
  const [reason, setReason] = useState("");
  const decide = useDecideApplication(app.id);
  const name = app.applicant_name || "the applicant";
  const close = () => {
    if (decide.isPending) return;
    setOpen(null);
    setReason("");
  };
  const submit = async () => {
    if (!open || !reason.trim()) return;
    if (await run(() => decide.mutateAsync({ decision: open, reason: reason.trim() }))) close();
  };
  const returning = open === "return";
  return (
    <>
      <div className="flex gap-2 border-t border-line pt-3">
        {canReturn && (
          <Button onClick={() => setOpen("return")} className="flex-1">
            Return to applicant…
          </Button>
        )}
        <Button variant="danger-quiet" onClick={() => setOpen("reject")} className="flex-1">
          Reject…
        </Button>
      </div>
      <Modal
        open={open !== null}
        title={returning ? `Return to ${name}?` : `Reject ${name}'s application?`}
        onClose={close}
        footer={
          <>
            <Button onClick={close} disabled={decide.isPending}>
              Cancel
            </Button>
            <Button
              variant={returning ? "primary" : "danger"}
              loading={decide.isPending}
              disabled={!reason.trim()}
              onClick={submit}
            >
              {returning ? "Return to applicant" : "Reject application"}
            </Button>
          </>
        }
      >
        <p>
          {returning
            ? "The application waits for the applicant. It can't be approved meanwhile; it opens for review again as soon as a new document is uploaded."
            : "The application is closed: its documents, values and loan details can no longer change, and it can't be approved later."}{" "}
          Your reason is saved with your name and the date, and shown on the application.
        </p>
        <label className="block space-y-1">
          <span className="font-medium text-ink">
            {returning ? "What does the applicant need to bring? (required)" : "Why is it rejected? (required)"}
          </span>
          <textarea
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            className="l-textarea"
            placeholder={
              returning
                ? "e.g. A payslip from the last 3 months and the family tree with the NOC."
                : "e.g. The monthly repayment would be 62% of net salary; the limit is 50%."
            }
          />
        </label>
      </Modal>
    </>
  );
}

/** Returned or rejected: who decided, when and why. A returned application can still be rejected. */
export function DecidedPanel({ app, run }: { app: Application; run: Run }) {
  const returned = app.status === "returned";
  return (
    <section aria-labelledby="decided-heading" className="rounded-panel border border-line bg-panel">
      <h2 id="decided-heading" className="border-b border-line px-4 py-3 text-title font-semibold text-ink">
        {returned ? "Returned to the applicant" : "Application rejected"}
      </h2>
      <div className="space-y-3 px-4 py-3 text-data">
        <p className="text-ink-2">
          By <span className="font-medium text-ink">{app.approved_by}</span> on {formatDateTime(app.approved_at)}.
        </p>
        {app.decision_note && (
          <div>
            <p className="text-xs text-ink-3">{returned ? "What the applicant needs to bring" : "Reason"}</p>
            <p className="text-ink [overflow-wrap:anywhere]">{app.decision_note}</p>
          </div>
        )}
        {returned && (
          <>
            <p className="text-ink-2">Uploading a document opens the application for review again.</p>
            <OtherDecisions app={app} run={run} canReturn={false} />
          </>
        )}
      </div>
    </section>
  );
}

/** Red only for real problems: documents that disagree, a failed lending rule, high risk. */
const SERIOUS = new Set(["failed", "mismatches", "rules", "risk"]);

const RISK_TEXT = { low: "text-pos", medium: "text-caution", high: "text-neg" } as const;

/** The repayment rating in one line: provisional until the documents are approved. */
function RatingLine({ app }: { app: Application }) {
  const r = app.rating;
  let text: React.ReactNode;
  if (app.product.rating === "none") text = "Not scored for this product";
  else if (!app.loan) text = "Not rated yet: no loan details";
  else if (!r) text = "Not rated yet";
  else if (isProvisional(app)) text = <>Provisional {r.score}/100, based on documents not yet checked</>;
  else
    text = (
      <>
        {r.score}/100, <span className={RISK_TEXT[r.risk]}>{RISK[r.risk].label}</span>
      </>
    );
  return (
    <p className="flex items-baseline justify-between gap-2 border-t border-line pt-2.5">
      <span className="text-ink-3">Repayment</span>
      <span className="text-right text-ink-2">{text}</span>
    </p>
  );
}

/** "No CID card in this application yet" (as recorded at approval) → "No CID card" */
const exceptionText = (s: string) => tidy(s.replace(/ in this application yet$/, ""));

/**
 * Approved. Green when nothing was open; amber "Approved with exceptions" when the officer approved with
 * something missing or unsettled, listing what was open at that moment and the officer's reason.
 */
export function ApprovedPanel({ app }: { app: Application }) {
  const ex = app.approved_with_exceptions;
  return (
    <section
      aria-labelledby="approved-heading"
      className={cn(
        "rounded-panel border px-4 py-3 text-data",
        ex ? "border-caution-line bg-caution-soft" : "border-pos-line bg-pos-soft",
      )}
    >
      <h2 id="approved-heading" className={cn("flex items-center gap-2 font-semibold", ex ? "text-caution" : "text-pos")}>
        {ex ? <CircleAlert aria-hidden className="h-4 w-4" /> : <Check aria-hidden className="h-4 w-4" />}
        {ex ? "Approved with exceptions" : "Application approved"}
      </h2>
      <p className="mt-1 text-ink-2">
        Signed off by <span className="font-medium text-ink">{app.approved_by}</span> on {formatDateTime(app.approved_at)}.
      </p>
      {ex && (
        <div className="mt-2 space-y-2">
          <div>
            <p className="text-xs text-ink-3">Open when approved</p>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-5 text-ink">
              {ex.items.map((i) => (
                <li key={i}>{exceptionText(i)}</li>
              ))}
            </ul>
          </div>
          {ex.reason && (
            <div>
              <p className="text-xs text-ink-3">Officer&apos;s reason</p>
              <p className="text-ink [overflow-wrap:anywhere]">{ex.reason}</p>
            </div>
          )}
        </div>
      )}
      {app.decision_note && (
        <div className="mt-2">
          {ex && <p className="text-xs text-ink-3">Note for the loan file</p>}
          <p className={cn("text-ink-2", !ex && "border-l-2 border-pos-line pl-3")}>{app.decision_note}</p>
        </div>
      )}
    </section>
  );
}

export function ExportButtons({ app, run }: { app: Application; run: Run }) {
  const save = (format: "json" | "csv") => run(() => downloadExport(app, format));
  return (
    <div className="flex items-center gap-2">
      <button onClick={() => save("csv")} className="l-btn-primary">
        <Download className="h-4 w-4" />
        Download for Excel
      </button>
      <button onClick={() => save("json")} className="l-btn-secondary">
        Download JSON
      </button>
    </div>
  );
}
