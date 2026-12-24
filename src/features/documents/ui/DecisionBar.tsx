"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Modal } from "@/src/components/ledger";
import { cn } from "@/src/lib/cn";
import { formatDateTime } from "@/src/lib/format";
import type { DocumentOut } from "../types/document";

/**
 * The bottom of the fields panel: approve or reject the document, or, once decided, who decided and when.
 * It sits under the field list in the layout (never on top of it). Approve and reject always ask first and say
 * exactly what will happen; no key press approves or rejects.
 */
export function DecisionBar({
  doc,
  label,
  applicant,
  editable,
  appLocked,
  attention,
  unsaved,
  edits,
  warnings,
  missing,
  next,
  onJump,
  onApprove,
  onReject,
  onReopen,
}: {
  doc: DocumentOut;
  /** "Payslip", "Guarantor's CID card"… */
  label: string;
  applicant: string;
  editable: boolean;
  appLocked: boolean;
  /** Fields (or document checks) that must be dealt with before approving: red flags and unsaved edits. */
  attention: number;
  unsaved: number;
  /** Each edited value, as "old → new". */
  edits: { label: string; from: string; to: string }[];
  /** Open yellow flags: they don't block approval, but the officer should see them before signing. */
  warnings: string[];
  missing: number;
  next: { href: string; label: string } | null;
  /** Move to the next field that needs attention. */
  onJump: () => void;
  onApprove: (note?: string) => Promise<boolean>;
  onReject: (note: string) => Promise<boolean>;
  onReopen: () => Promise<boolean>;
}) {
  const [dialog, setDialog] = useState<"approve" | "reject" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const lower = label.charAt(0).toLowerCase() + label.slice(1);
  const name = label.startsWith("CID") ? label : lower;

  const close = () => {
    if (busy) return;
    setDialog(null);
    setNote("");
  };
  const act = async (fn: () => Promise<boolean>) => {
    setBusy(true);
    const ok = await fn();
    setBusy(false);
    if (ok) {
      setDialog(null);
      setNote("");
    }
  };

  if (doc.status === "approved" || doc.status === "rejected") {
    const approved = doc.status === "approved";
    return (
      <Bar>
        <div className="min-w-0 flex-1 text-data">
          <p className="font-semibold text-ink">
            {approved ? "Approved" : "Rejected"} by {doc.reviewed_by}
            {doc.reviewed_at && (
              <span className="font-normal text-ink-2">
                {" "}
                on {formatDateTime(doc.reviewed_at)}
              </span>
            )}
          </p>
          {doc.review_note && <p className="truncate text-ink-2" title={doc.review_note}>Note: {doc.review_note}</p>}
        </div>
        {!appLocked && (
          <Button loading={busy} onClick={() => act(onReopen)}>
            Reopen document
          </Button>
        )}
        {next && (
          <Link href={next.href} className="l-btn-primary">
            {next.label}
          </Link>
        )}
      </Bar>
    );
  }

  if (appLocked) {
    return (
      <Bar>
        <p className="text-data text-ink-2">The application is approved, so this document can no longer change.</p>
      </Bar>
    );
  }
  if (!editable) return null;

  const blocker =
    attention > 0
      ? `${attention} ${attention === 1 ? "item needs" : "items need"} attention before approving${unsaved > 0 ? ", including unsaved edits" : ""}.`
      : null;

  return (
    <>
      <Bar>
        <p
          id="approve-blocker"
          className={cn("flex min-w-0 items-center gap-2 text-data", blocker ? "w-full text-caution" : "flex-1 text-ink-2")}
        >
          <span>{blocker ?? "Not approved yet."}</span>
          {blocker && (
            <Button variant="ghost" onClick={onJump} className="h-7 px-2 text-data text-accent underline underline-offset-2">
              Go to next
            </Button>
          )}
        </p>
        <div className="ml-auto flex gap-2">
          <Button variant="danger-quiet" onClick={() => setDialog("reject")} disabled={unsaved > 0}>
            Reject document
          </Button>
          <Button
            variant="primary"
            onClick={() => setDialog("approve")}
            disabled={blocker !== null}
            aria-describedby="approve-blocker"
          >
            Approve document
          </Button>
        </div>
      </Bar>

      <Modal
        open={dialog === "approve"}
        title={`Approve ${name}?`}
        onClose={close}
        footer={
          <>
            <Button onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button variant="primary" loading={busy} onClick={() => act(() => onApprove(note.trim() || undefined))}>
              Approve {name}
            </Button>
          </>
        }
      >
        <p>
          The values on screen become the approved {name} in{" "}
          <span className="font-medium text-ink">{applicant}</span>&apos;s application, recorded under your name with
          today&apos;s date and time.
        </p>
        {edits.length > 0 && (
          <div>
            <p className="font-medium text-ink">
              {edits.length === 1 ? "1 edited value" : `${edits.length} edited values`} (the extracted ones stay in the
              history):
            </p>
            <ul className="mt-1 space-y-0.5">
              {edits.map((e) => (
                <li key={e.label} className="text-data">
                  {e.label}: <span className="text-ink-3">{e.from || "empty"}</span> →{" "}
                  <span className="font-medium text-ink">{e.to || "empty"}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {warnings.length > 0 && (
          <div>
            <p className="font-medium text-caution">
              {warnings.length === 1 ? "1 open warning" : `${warnings.length} open warnings`} (yellow, not blocking):
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {warnings.map((w) => (
                <li key={w} className="text-data">
                  {w}
                </li>
              ))}
            </ul>
          </div>
        )}
        <ul className="list-disc space-y-1 pl-5">
          {missing > 0 && (
            <li>
              {missing} {missing === 1 ? "detail is" : "details are"} missing and will stay empty.
            </li>
          )}
          <li>To change anything later, reopen the document. Reopening is recorded too.</li>
        </ul>
        <NoteField value={note} onChange={setNote} label="Note (optional)" />
      </Modal>

      <Modal
        open={dialog === "reject"}
        title={`Reject ${name}?`}
        onClose={close}
        footer={
          <>
            <Button onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} disabled={!note.trim()} onClick={() => act(() => onReject(note.trim()))}>
              Reject {name}
            </Button>
          </>
        }
      >
        <p>
          The {name} is left out of the checks, and the application&apos;s checklist shows it as still needed from{" "}
          <span className="font-medium text-ink">{applicant}</span>. The reason is saved with your name.
        </p>
        <NoteField value={note} onChange={setNote} label="Reason (required)" required />
      </Modal>
    </>
  );
}

function Bar({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-panel px-4 py-3">{children}</div>
  );
}

function NoteField({
  value,
  onChange,
  label,
  required = false,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  required?: boolean;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-data font-medium text-ink">{label}</span>
      <textarea
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="l-input h-auto resize-none py-1.5"
      />
    </label>
  );
}
