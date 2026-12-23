"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useOnShow } from "@/lib/useOnShow";
import { AlertIcon, CheckIcon, ChevronLeft, ChevronRight, PencilIcon, XIcon } from "@/components/Icons";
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

/** Screen 3: one document. The original on the left, what the model read (and what it doubts) on the right. */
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

  // Shown again after a visit to another page or tab: reload the document and its application.
  useOnShow(async () => {
    try {
      const [d, a] = await Promise.all([getDocument(doc.id), getApplication(app.id)]);
      setDoc(d);
      setApp(a);
    } catch (e) {
      setError((e as Error).message);
    }
  });

  // Poll while the model is reading (after upload or "Read again").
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
  const openFlags = doc.flags.filter((f) => !f.resolved);
  const openErrors = openFlags.filter((f) => f.severity === "error");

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
      <nav className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link href={`/applications/${app.id}`} className="inline-flex items-center gap-1 text-text-2 hover:text-primary">
          <ChevronLeft className="h-4 w-4" />
          <span className="font-medium text-text">{app.applicant_name || "Application"}</span>
          {app.reference && <span className="text-text-3">({app.reference})</span>}
        </Link>
        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
          <Pager doc={prev} label="Previous document" Icon={ChevronLeft} />
          <span className="px-2 text-xs text-text-3">
            Document {index + 1} of {docs.length}
          </span>
          <Pager doc={next} label="Next document" Icon={ChevronRight} />
        </div>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div className="h-[60vh] lg:sticky lg:top-4 lg:h-[calc(100vh-9rem)]">
          <ImageViewer src={documentImageUrl(doc.id)} alt={doc.original_filename} scanning={reading} />
        </div>

        <div className="space-y-4">
          <header className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight">{DOC_TYPE_LABELS[doc.doc_type]}</h1>
              <StatusBadge status={doc.status} />
            </div>
            <p className="text-sm text-text-2">
              {reading
                ? "The model is reading this document."
                : doc.fields.length > 0
                  ? summary(doc.fields.length, openFlags, doc.ocr_seconds)
                  : doc.original_filename}
            </p>
          </header>

          {error && (
            <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-bad-line bg-bad-soft px-3 py-2 text-sm text-bad">
              <span>{error}</span>
              <button onClick={() => setError(null)} aria-label="Dismiss" className="shrink-0 rounded p-0.5 hover:bg-bad/10">
                <XIcon className="h-4 w-4" />
              </button>
            </div>
          )}

          {appLocked && (
            <p className="rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text-2">
              The application is approved, so this document can no longer be changed.
            </p>
          )}

          {doc.status === "failed" && (
            <div className="space-y-2 rounded-lg border border-bad-line bg-bad-soft p-3 text-sm text-bad">
              <p>
                <span className="font-medium">The model couldn&apos;t read this document.</span> {doc.error}
              </p>
              {!appLocked && (
                <button onClick={() => act(() => reprocessDocument(doc.id))} className="btn-quiet">
                  Read again
                </button>
              )}
            </div>
          )}

          {doc.fields.length > 0 && (
            <section className="card" aria-labelledby="fields-heading">
              <div className="flex items-baseline justify-between border-b border-border px-5 py-4">
                <h2 id="fields-heading" className="font-semibold">
                  Details from the document
                </h2>
                {editable && <span className="text-xs text-text-3">Click a value to fix it</span>}
              </div>
              <div className="divide-y divide-border">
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
              </div>
            </section>
          )}

          {otherFlags.length > 0 && (
            <section className="card space-y-2 px-5 py-4">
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
            <Link
              href={nextToReview ? `/documents/${nextToReview.id}` : `/applications/${app.id}`}
              className="btn-primary w-full"
            >
              {nextToReview
                ? `Review the next document: ${DOC_TYPE_LABELS[nextToReview.doc_type]}`
                : "All documents decided. Back to the application"}
            </Link>
          )}

          {doc.page_text && (
            <details className="card group">
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
                <span>
                  <span className="block font-semibold">Full page text</span>
                  <span className="block text-xs text-text-3">
                    Everything the model read, used to double-check each field
                  </span>
                </span>
                <span aria-hidden className="text-text-3 transition-transform group-open:rotate-90">
                  ›
                </span>
              </summary>
              <pre className="max-h-96 overflow-auto border-t border-border bg-bg/60 px-4 py-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-text-2">
                {doc.page_text}
              </pre>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}

function summary(fields: number, open: Flag[], seconds: number | null | undefined) {
  const time = seconds != null ? ` in ${seconds.toFixed(1)} seconds` : "";
  if (open.length === 0) return `Read ${fields} fields${time}. Every check passed.`;
  return `Read ${fields} fields${time}. ${open.length} ${open.length > 1 ? "things need" : "thing needs"} your attention.`;
}

function Pager({ doc, label, Icon }: { doc: Application["documents"][number] | null; label: string; Icon: typeof ChevronLeft }) {
  if (!doc)
    return (
      <span aria-hidden className="grid h-7 w-7 place-items-center rounded-md text-border-strong">
        <Icon className="h-4 w-4" />
      </span>
    );
  return (
    <Link
      href={`/documents/${doc.id}`}
      title={`${label}: ${DOC_TYPE_LABELS[doc.doc_type]}`}
      aria-label={`${label}: ${DOC_TYPE_LABELS[doc.doc_type]}`}
      className="grid h-7 w-7 place-items-center rounded-md text-text-2 hover:bg-bg hover:text-primary"
    >
      <Icon className="h-4 w-4" />
    </Link>
  );
}

// ---------- One field: the verification column, the value, and what was flagged ----------

type Verdict = "ok" | "warn" | "bad" | "corrected" | "empty";

const VERDICT: Record<Verdict, { Icon: typeof CheckIcon | null; cls: string; label: string }> = {
  ok: { Icon: CheckIcon, cls: "bg-ok-soft text-ok", label: "Checked against the page" },
  warn: { Icon: AlertIcon, cls: "bg-warn-soft text-warn", label: "Worth a look" },
  bad: { Icon: XIcon, cls: "bg-bad text-white", label: "Looks wrong" },
  corrected: { Icon: PencilIcon, cls: "bg-primary-soft text-primary", label: "Corrected by a reviewer" },
  empty: { Icon: null, cls: "bg-subtle text-text-3", label: "Not found on the document" },
};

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
  const verdict: Verdict = open.some((f) => f.severity === "error")
    ? "bad"
    : open.length > 0
      ? "warn"
      : field.corrected
        ? "corrected"
        : field.final_value
          ? "ok"
          : "empty";
  const v = VERDICT[verdict];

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
  // Only mention the model's raw answer when it really differs, not just in formatting ("1,12,500" vs "112500").
  const modelDiffers = sameText(field.raw_value) !== sameText(field.final_value);
  const inputTone =
    verdict === "bad"
      ? "border-bad-line bg-bad-soft/60"
      : verdict === "warn"
        ? "border-warn-line bg-warn-soft/60"
        : "border-transparent bg-transparent hover:border-border-strong";

  return (
    <div className={`flex gap-3 px-4 py-3 ${verdict === "bad" ? "bg-bad-soft/30" : ""}`}>
      <span
        title={v.label}
        className={`mt-6 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${v.cls}`}
      >
        {v.Icon ? <v.Icon className="h-3.5 w-3.5" /> : <span aria-hidden>–</span>}
        <span className="sr-only">{v.label}</span>
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor={`field-${field.name}`} className="text-xs font-medium text-text-3">
            {label}
          </label>
          {field.corrected && <span className="text-xs text-primary">Corrected by {field.corrected_by}</span>}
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
            placeholder={editable ? "Not found. Type the value from the document" : "Not found"}
            className={`-mx-2 min-w-0 flex-1 rounded-md border px-2 py-1 text-[15px] font-medium text-text outline-none placeholder:font-normal placeholder:text-text-3 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20 disabled:text-text ${inputTone}`}
          />
          {dirty && editable && (
            <button onClick={save} disabled={saving} className="btn-primary px-3 py-1">
              {saving ? "Saving" : "Save"}
            </button>
          )}
        </div>
        {(amount || modelDiffers) && (
          <p className="text-xs text-text-3">
            {amount && <span className="text-text-2">{amount}</span>}
            {amount && modelDiffers && <span className="mx-1.5 text-border-strong">|</span>}
            {modelDiffers && <>The model read {field.raw_value ? `“${field.raw_value}”` : "nothing"}</>}
          </p>
        )}
        {flags.map((flag) => (
          <FlagItem key={flag.id} flag={flag} editable={editable} onResolve={(note) => onResolve(flag.id, note)} />
        ))}
      </div>
    </div>
  );
}

const sameText = (s: string | null | undefined) =>
  (s ?? "")
    .replace(/\.0+$/, "")
    .replace(/[^0-9a-z]/gi, "")
    .toLowerCase();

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
      <p className="text-xs text-text-3">
        <span className="line-through">{flag.message}</span>
        <span className="ml-1.5">
          Marked fine by {flag.resolved_by}
          {flag.resolution_note && <>: {flag.resolution_note}</>}
        </span>
      </p>
    );
  }

  const isError = flag.severity === "error";
  return (
    <div className={`rounded-md border px-2.5 py-2 text-xs ${isError ? "border-bad-line bg-bad-soft text-bad" : "border-warn-line bg-warn-soft text-warn"}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="leading-relaxed">{flag.message}</span>
        {editable && !resolving && (
          <button
            onClick={() => setResolving(true)}
            className="shrink-0 rounded border border-current/30 bg-surface/70 px-2 py-0.5 font-medium hover:bg-surface"
          >
            It&apos;s correct
          </button>
        )}
      </div>
      {resolving && (
        <form
          className="mt-2 flex gap-1.5"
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
            placeholder="How did you check? (optional)"
            className="min-w-0 flex-1 rounded border border-border-strong bg-surface px-2 py-1 text-text"
          />
          <button disabled={busy} className="rounded bg-text px-2.5 font-medium text-white disabled:opacity-50">
            Confirm
          </button>
          <button type="button" onClick={() => setResolving(false)} className="px-1 text-text-2 hover:underline">
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}

// ---------- Decision ----------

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
      <section className={`rounded-xl border px-5 py-4 text-sm ${approved ? "border-ok-line bg-ok-soft" : "border-border bg-subtle"}`}>
        <p className={`font-semibold ${approved ? "text-ok" : "text-text-2"}`}>
          {approved ? "Document approved" : "Document rejected"}
        </p>
        <p className="mt-0.5 text-text-2">
          By <span className="font-medium text-text">{doc.reviewed_by}</span>
          {doc.reviewed_at && (
            <> on {new Date(doc.reviewed_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</>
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
        className={`input mt-3 resize-none ${rejecting ? "border-bad-line" : ""}`}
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
