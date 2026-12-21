"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ImageViewer } from "@/components/ImageViewer";
import { StatusBadge } from "@/components/StatusBadge";
import {
  AMOUNT_FIELDS,
  approveDocument,
  correctField,
  DOC_TYPE_LABELS,
  documentImageUrl,
  FIELD_LABELS,
  formatNu,
  getApplication,
  getDocument,
  rejectDocument,
  reopenDocument,
  reprocessDocument,
  resolveFlag,
  type Application,
  type DocumentOut,
  type Field,
  type Flag,
} from "@/lib/api";

const POLL_MS = 1500;
const IN_PROGRESS = new Set(["queued", "processing"]);
const REVIEWABLE = new Set(["ready", "needs_review"]);

/** Screen 3: one document. Image on the left, what the model read on the right. */
export function DocumentReview({ initialDoc, initialApp }: { initialDoc: DocumentOut; initialApp: Application }) {
  const [doc, setDoc] = useState(initialDoc);
  const [app, setApp] = useState(initialApp);
  const [error, setError] = useState<string | null>(null);

  /** Every review call returns the whole document with fresh flags: just replace our copy. */
  const act = useCallback(
    async (fn: () => Promise<DocumentOut>, opts: { refreshApp?: boolean } = {}) => {
      setError(null);
      try {
        setDoc(await fn());
        if (opts.refreshApp) setApp(await getApplication(app.id));
        return true;
      } catch (e) {
        setError((e as Error).message);
        return false;
      }
    },
    [app.id],
  );

  // Poll while the model is reading (after upload or Reprocess).
  const reading = IN_PROGRESS.has(doc.status);
  useEffect(() => {
    if (!reading) return;
    const t = setInterval(async () => {
      try {
        setDoc(await getDocument(doc.id));
      } catch (e) {
        setError((e as Error).message);
      }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [reading, doc.id]);

  const appLocked = app.status === "approved";
  const editable = !appLocked && REVIEWABLE.has(doc.status);
  const decided = doc.status === "approved" || doc.status === "rejected";

  // Flags attached to a field are shown next to it; the rest get their own list.
  const fieldNames = new Set(doc.fields.map((f) => f.name));
  const flagsFor = (name: string) => doc.flags.filter((f) => f.field_name === name);
  const otherFlags = doc.flags.filter((f) => !f.field_name || !fieldNames.has(f.field_name));
  const openErrors = doc.flags.filter((f) => !f.resolved && f.severity === "error");

  // Neighbours in the application, for prev/next and "next document to review".
  const docs = app.documents;
  const index = docs.findIndex((d) => d.id === doc.id);
  const prev = index > 0 ? docs[index - 1] : null;
  const next = index >= 0 && index < docs.length - 1 ? docs[index + 1] : null;
  const nextToReview = [...docs.slice(index + 1), ...docs.slice(0, Math.max(index, 0))].find((d) =>
    REVIEWABLE.has(d.status),
  );

  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link href={`/applications/${app.id}`} className="text-sky-700 hover:underline">
          ← {app.reference || app.id.slice(0, 8)}
          {app.applicant_name && <span className="text-zinc-500"> · {app.applicant_name}</span>}
        </Link>
        <div className="flex items-center gap-3">
          {prev ? (
            <Link href={`/documents/${prev.id}`} className="text-sky-700 hover:underline">
              ‹ {DOC_TYPE_LABELS[prev.doc_type]}
            </Link>
          ) : (
            <span className="text-zinc-300">‹ Previous</span>
          )}
          <span className="text-zinc-500">
            {index + 1} of {docs.length}
          </span>
          {next ? (
            <Link href={`/documents/${next.id}`} className="text-sky-700 hover:underline">
              {DOC_TYPE_LABELS[next.doc_type]} ›
            </Link>
          ) : (
            <span className="text-zinc-300">Next ›</span>
          )}
        </div>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="h-[60vh] lg:sticky lg:top-4 lg:h-[calc(100vh-10rem)]">
          <ImageViewer src={documentImageUrl(doc.id)} alt={doc.original_filename} />
        </div>

        <div className="space-y-5">
          <header>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-semibold">{DOC_TYPE_LABELS[doc.doc_type]}</h1>
              <StatusBadge status={doc.status} />
            </div>
            <p className="mt-0.5 text-sm text-zinc-500">
              {doc.original_filename}
              {doc.ocr_seconds != null && <> · read in {doc.ocr_seconds.toFixed(1)} s</>}
            </p>
          </header>

          {error && (
            <div className="flex items-start justify-between gap-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              <span>{error}</span>
              <button onClick={() => setError(null)} aria-label="Dismiss" className="text-red-600 hover:text-red-900">
                ✕
              </button>
            </div>
          )}

          {appLocked && (
            <p className="rounded border border-zinc-200 bg-zinc-100 px-3 py-2 text-sm text-zinc-600">
              The application is approved, so this document is read-only.
            </p>
          )}

          {reading && (
            <p className="flex items-center gap-2 rounded border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-800">
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-sky-200 border-t-sky-600" />
              The model is reading this document…
            </p>
          )}

          {doc.status === "failed" && (
            <div className="space-y-2 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              <p>
                <span className="font-medium">Processing failed:</span> {doc.error || "unknown error"}
              </p>
              {!appLocked && (
                <button
                  onClick={() => act(() => reprocessDocument(doc.id))}
                  className="rounded border border-red-300 bg-white px-2 py-1 hover:bg-red-100"
                >
                  Reprocess
                </button>
              )}
            </div>
          )}

          {doc.fields.length > 0 && (
            <section className="space-y-3 rounded-lg bg-white p-4 shadow-sm">
              <h2 className="font-semibold">Fields</h2>
              {doc.fields.map((f) => (
                <FieldRow
                  key={f.name}
                  field={f}
                  flags={flagsFor(f.name)}
                  editable={editable}
                  onSave={(value) => act(() => correctField(doc.id, f.name, value))}
                  onResolve={(flagId, note) => act(() => resolveFlag(doc.id, flagId, note))}
                />
              ))}
            </section>
          )}

          {otherFlags.length > 0 && (
            <section className="space-y-2 rounded-lg bg-white p-4 shadow-sm">
              <h2 className="font-semibold">Other checks</h2>
              {otherFlags.map((flag) => (
                <FlagItem
                  key={flag.id}
                  flag={flag}
                  editable={editable}
                  onResolve={(note) => act(() => resolveFlag(doc.id, flag.id, note))}
                />
              ))}
            </section>
          )}

          <DecisionPanel
            doc={doc}
            editable={editable}
            canReopen={decided && !appLocked}
            openErrors={openErrors.length}
            onApprove={(note) => act(() => approveDocument(doc.id, note), { refreshApp: true })}
            onReject={(note) => act(() => rejectDocument(doc.id, note), { refreshApp: true })}
            onReopen={() => act(() => reopenDocument(doc.id), { refreshApp: true })}
          />

          {decided && (
            <p className="text-sm">
              {nextToReview ? (
                <Link href={`/documents/${nextToReview.id}`} className="font-medium text-sky-700 hover:underline">
                  Next document to review: {DOC_TYPE_LABELS[nextToReview.doc_type]} →
                </Link>
              ) : (
                <Link href={`/applications/${app.id}`} className="font-medium text-sky-700 hover:underline">
                  All documents decided. Back to the application →
                </Link>
              )}
            </p>
          )}

          {doc.page_text && (
            <details className="rounded-lg bg-white shadow-sm">
              <summary className="cursor-pointer px-4 py-3 font-semibold">Page text (what the model read)</summary>
              <pre className="max-h-96 overflow-auto border-t border-zinc-100 px-4 py-3 font-mono text-xs whitespace-pre-wrap">
                {doc.page_text}
              </pre>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}

function FieldRow({
  field,
  flags,
  editable,
  onSave,
  onResolve,
}: {
  field: Field;
  flags: Flag[];
  editable: boolean;
  onSave: (value: string | null) => Promise<boolean>;
  onResolve: (flagId: number, note?: string) => Promise<boolean>;
}) {
  // null = not editing: show the server's (normalised) value. A string = what the officer is typing.
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const shown = draft ?? field.final_value ?? "";
  const dirty = draft !== null && draft !== (field.final_value ?? "");

  const open = flags.filter((f) => !f.resolved);
  const tone = open.some((f) => f.severity === "error")
    ? "border-red-400 bg-red-50 focus:ring-red-300"
    : open.length > 0
      ? "border-amber-400 bg-amber-50 focus:ring-amber-300"
      : "border-zinc-300 focus:ring-sky-300";

  async function save() {
    if (!dirty || draft === null) return;
    setSaving(true);
    const ok = await onSave(draft.trim() ? draft : null);
    // On success show the server's normalised value; on failure keep the draft so the officer can fix it.
    if (ok) setDraft(null);
    setSaving(false);
  }

  const label = FIELD_LABELS[field.name] ?? field.name;
  const amount = AMOUNT_FIELDS.has(field.name) ? formatNu(field.final_value) : null;
  const modelDiffers = field.raw_value !== field.final_value;

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={`field-${field.name}`} className="text-sm font-medium text-zinc-700">
          {label}
        </label>
        {field.corrected && (
          <span className="rounded bg-violet-100 px-1.5 py-0.5 text-xs text-violet-800">
            corrected by {field.corrected_by}
          </span>
        )}
      </div>
      <div className="flex gap-2">
        <input
          id={`field-${field.name}`}
          value={shown}
          disabled={!editable}
          readOnly={saving} // not disabled: disabling would drop keyboard focus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") setDraft(null);
          }}
          placeholder={editable ? "empty: type the value from the document" : "empty"}
          className={`min-w-0 flex-1 rounded border px-2 py-1.5 text-sm outline-none focus:ring-2 disabled:text-zinc-600 ${tone}`}
        />
        {dirty && editable && (
          <button
            onClick={save}
            disabled={saving}
            className="rounded bg-zinc-900 px-3 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
          >
            {saving ? "…" : "Save"}
          </button>
        )}
      </div>
      {(amount || modelDiffers) && (
        <p className="text-xs text-zinc-500">
          {amount}
          {amount && modelDiffers && " · "}
          {modelDiffers && <>model read: {field.raw_value ? `“${field.raw_value}”` : "nothing"}</>}
        </p>
      )}
      {flags.map((flag) => (
        <FlagItem key={flag.id} flag={flag} editable={editable} onResolve={(note) => onResolve(flag.id, note)} />
      ))}
    </div>
  );
}

function FlagItem({
  flag,
  editable,
  onResolve,
}: {
  flag: Flag;
  editable: boolean;
  onResolve: (note?: string) => Promise<boolean>;
}) {
  const [resolving, setResolving] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  if (flag.resolved) {
    return (
      <p className="text-xs text-zinc-500">
        <span className="line-through">{flag.message}</span> · resolved by {flag.resolved_by}
        {flag.resolution_note && <> (“{flag.resolution_note}”)</>}
      </p>
    );
  }

  const isError = flag.severity === "error";
  return (
    <div
      className={`rounded px-2 py-1.5 text-xs ${isError ? "bg-red-100 text-red-900" : "bg-amber-100 text-amber-900"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span>
          <span className="font-semibold">{isError ? "Error" : "Warning"}:</span> {flag.message}
        </span>
        {editable && !resolving && (
          <button
            onClick={() => setResolving(true)}
            className="shrink-0 rounded border border-current/30 bg-white/60 px-1.5 py-0.5 hover:bg-white"
          >
            Value is fine
          </button>
        )}
      </div>
      {resolving && (
        <form
          className="mt-1.5 flex gap-1"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            if (!(await onResolve(note.trim() || undefined))) setBusy(false);
          }}
        >
          <input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why? e.g. checked against the original (optional)"
            className="min-w-0 flex-1 rounded border border-zinc-300 bg-white px-1.5 py-1 text-zinc-900"
          />
          <button disabled={busy} className="rounded bg-zinc-900 px-2 font-medium text-white disabled:opacity-50">
            Resolve
          </button>
          <button type="button" onClick={() => setResolving(false)} className="px-1 hover:underline">
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}

function DecisionPanel({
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
      <section
        className={`space-y-2 rounded-lg border p-4 text-sm ${
          approved ? "border-emerald-200 bg-emerald-50" : "border-zinc-300 bg-zinc-100"
        }`}
      >
        <p>
          <span className="font-semibold">{approved ? "Approved" : "Rejected"}</span> by {doc.reviewed_by}
          {doc.reviewed_at && <> on {new Date(doc.reviewed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</>}
        </p>
        {doc.review_note && <p className="text-zinc-700">“{doc.review_note}”</p>}
        {canReopen && (
          <button
            onClick={() => run(onReopen)}
            disabled={busy}
            className="rounded border border-zinc-300 bg-white px-3 py-1.5 hover:bg-zinc-50 disabled:opacity-50"
          >
            Reopen to change
          </button>
        )}
      </section>
    );
  }

  if (!editable) return null;

  return (
    <section className="space-y-2 rounded-lg bg-white p-4 shadow-sm">
      <h2 className="font-semibold">Decision</h2>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder={rejecting ? "Reason for rejecting (required)" : "Note (optional)"}
        className={`w-full rounded border px-2 py-1.5 text-sm ${rejecting ? "border-red-300" : "border-zinc-300"}`}
      />
      {rejecting ? (
        <div className="flex gap-2">
          <button
            onClick={() => run(() => onReject(note.trim()))}
            disabled={busy || !note.trim()}
            className="rounded bg-red-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-600 disabled:bg-zinc-300"
          >
            Reject document
          </button>
          <button onClick={() => setRejecting(false)} className="px-2 text-sm hover:underline">
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => run(() => onApprove(note.trim() || undefined))}
            disabled={busy || openErrors > 0}
            className="rounded bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-300"
          >
            Approve document
          </button>
          <button
            onClick={() => setRejecting(true)}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50"
          >
            Reject…
          </button>
          {openErrors > 0 && (
            <span className="text-xs text-zinc-500">
              Fix or resolve {openErrors} error{openErrors > 1 ? "s" : ""} first. Warnings don&apos;t block.
            </span>
          )}
        </div>
      )}
    </section>
  );
}
