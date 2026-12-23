"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useOnShow } from "@/lib/useOnShow";
import { AlertIcon, CheckIcon, DownloadIcon, PlusIcon, UploadIcon, XIcon } from "@/components/Icons";
import { DOC_ICONS, NextStep, slotState, SLOT_WORDS, type SlotState } from "@/components/LoanBits";
import { StatusBadge } from "@/components/StatusBadge";
import {
  ALLOWED_EXTENSIONS,
  AMOUNT_FIELDS,
  ApiError,
  approveApplication,
  DOC_TYPE_LABELS,
  documentImageUrl,
  downloadExport,
  FIELD_LABELS,
  formatNu,
  getApplication,
  getAudit,
  getDocument,
  MAX_UPLOAD_BYTES,
  reprocessDocument,
  uploadDocument,
  type Application,
  type Audit,
  type Check,
  type DocType,
  type DocumentOut,
  type DocumentSummary,
} from "@/lib/api";
import { nextStep, REQUIRED_DOCS } from "@/lib/progress";
import { EligibilityPanel } from "./EligibilityPanel";

const POLL_MS = 1500;
const IN_PROGRESS = new Set(["queued", "processing"]);
const REVIEWABLE = new Set(["ready", "needs_review"]);

/** Screen 2: one loan application. Starts from server-rendered data, then keeps itself fresh. */
export function ApplicationView({ initial }: { initial: Application }) {
  const [app, setApp] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [auditVersion, setAuditVersion] = useState(0);

  const refresh = useCallback(async () => {
    try {
      setApp(await getApplication(initial.id));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [initial.id]);

  // Coming back from a document's review page (or another tab): show what changed there.
  useOnShow(() => {
    refresh();
    setAuditVersion((v) => v + 1);
  });

  /** Run a write; show its error message, then reload the application and the audit trail. */
  const act = useCallback(
    async (fn: () => Promise<unknown>) => {
      setError(null);
      try {
        await fn();
        return true;
      } catch (e) {
        setError((e as Error).message);
        return false;
      } finally {
        await refresh();
        setAuditVersion((v) => v + 1);
      }
    },
    [refresh],
  );

  // Poll while the model is still reading a document (≈5–15 s each with the real model).
  // Polling the whole application (not each document) also refreshes the cross-document checks.
  const reading = app.documents.some((d) => IN_PROGRESS.has(d.status));
  useEffect(() => {
    if (!reading) return;
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, [reading, refresh]);

  const locked = app.status === "approved";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{app.applicant_name || "Unnamed applicant"}</h1>
            <StatusBadge status={app.status} />
          </div>
          <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-text-2">
            <span>Loan {app.reference || `#${app.id.slice(0, 8)}`}</span>
            <span>Received {formatTime(app.created_at)}</span>
          </p>
        </div>
        {locked ? <ExportButtons app={app} onError={setError} /> : <NextStepBox app={app} />}
      </header>

      <Steps app={app} />

      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          {(app.loan || (!locked && app.documents.length > 0)) && <EligibilityPanel app={app} act={act} />}
          <ApplicantSummary docs={app.documents} />
          <section className="card" aria-labelledby="docs-heading">
            <div className="border-b border-border px-5 py-4">
              <h2 id="docs-heading" className="font-semibold">
                Documents
              </h2>
              <p className="text-sm text-text-2">Upload each one; the model reads it in about 10 seconds.</p>
            </div>
            <ul className="divide-y divide-border">
              {REQUIRED_DOCS.map((t) => (
                <DocSlot key={t} type={t} docs={app.documents} applicationId={app.id} locked={locked} act={act} />
              ))}
            </ul>
          </section>
        </div>

        <aside className="space-y-6">
          <ChecksPanel app={app} />
          {locked ? <ApprovedPanel app={app} /> : <ApprovePanel app={app} act={act} />}
          <AuditTrail applicationId={app.id} version={auditVersion} />
        </aside>
      </div>
    </div>
  );
}

type Act = (fn: () => Promise<unknown>) => Promise<boolean>;

function ErrorBanner({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-bad-line bg-bad-soft px-4 py-3 text-sm text-bad">
      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="flex-1">{message}</span>
      <button onClick={onClose} className="shrink-0 rounded p-0.5 hover:bg-bad/10" aria-label="Dismiss">
        <XIcon className="h-4 w-4" />
      </button>
    </div>
  );
}

function NextStepBox({ app }: { app: Application }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-2.5 text-sm">
      <p className="text-xs text-text-3">Next step</p>
      <NextStep step={nextStep(app)} />
    </div>
  );
}

// ---------- The four stages of checking a loan file (a real sequence, so numbered) ----------

function Steps({ app }: { app: Application }) {
  const active = app.documents.filter((d) => d.status !== "rejected");
  const uploaded = REQUIRED_DOCS.every((t) => active.some((d) => d.doc_type === t));
  const checked = active.length > 0 && active.every((d) => d.status === "approved");
  const consistent = checked && !app.checks.some((c) => c.severity === "error");
  const approved = app.status === "approved";
  const decided = !!app.rating && checked && consistent;
  const done = [uploaded, checked, consistent || approved, decided || approved, approved];
  const current = done.findIndex((d) => !d);
  const labels = ["Upload documents", "Check each document", "Compare documents", "Rate repayment", "Approve"];

  return (
    <ol className="grid gap-2 sm:grid-cols-5">
      {labels.map((label, i) => {
        const state = done[i] ? "done" : i === current ? "current" : "later";
        return (
          <li
            key={label}
            aria-current={state === "current" ? "step" : undefined}
            className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm ${
              state === "current"
                ? "border-primary-line bg-primary-soft font-medium text-primary"
                : state === "done"
                  ? "border-border bg-surface text-text-2"
                  : "border-border bg-surface text-text-3"
            }`}
          >
            <span
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                state === "done" ? "bg-ok text-white" : state === "current" ? "bg-primary text-white" : "bg-subtle text-text-3"
              }`}
            >
              {state === "done" ? <CheckIcon className="h-3.5 w-3.5" /> : i + 1}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}

// ---------- Applicant at a glance: the facts a loan officer needs, and whether the documents agree ----------

const SUMMARY_FIELDS = ["full_name", "cid_no", "employer", "designation", "net_salary", "gross_salary", "month"];

function ApplicantSummary({ docs }: { docs: DocumentSummary[] }) {
  const [read, setRead] = useState<DocumentOut[]>([]);
  // Only documents the model has finished reading (and that weren't rejected or failed) have fields.
  const usable = docs.filter((d) => !IN_PROGRESS.has(d.status) && d.status !== "failed" && d.status !== "rejected");
  const key = usable.map((d) => `${d.id}:${d.status}:${d.open_flags}`).join(",");

  useEffect(() => {
    let cancelled = false;
    const ids = key ? key.split(",").map((k) => k.split(":")[0]) : [];
    Promise.all(ids.map((id) => getDocument(id, false)))
      .then((r) => !cancelled && setRead(r))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [key]);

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
                      <CheckIcon className="h-3.5 w-3.5" />
                      Same on {values.length} documents
                    </span>
                  )}
                </dd>
              ) : (
                <dd className="mt-1 space-y-1">
                  {values.map((v) => (
                    <p key={v.doc.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-bad">{show(v.value)}</span>
                      <span className="text-xs text-text-3">{DOC_TYPE_LABELS[v.doc.doc_type]}</span>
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

// ---------- Documents: one slot per required document ----------

const DOC_HINTS: Record<DocType, string> = {
  cid_card: "Front of the citizenship ID card",
  payslip: "Latest monthly pay slip",
  salary_certificate: "Letter from the employer",
};

const SLOT_STYLE: Record<SlotState, string> = {
  missing: "bg-subtle text-text-3",
  reading: "bg-primary-soft text-primary",
  todo: "bg-subtle text-text-2",
  problem: "bg-warn-soft text-warn",
  done: "bg-ok-soft text-ok",
};

function DocSlot({
  type,
  docs,
  applicationId,
  locked,
  act,
}: {
  type: DocType;
  docs: DocumentSummary[];
  applicationId: string;
  locked: boolean;
  act: Act;
}) {
  const mine = docs.filter((d) => d.doc_type === type);
  const state = slotState(docs, type);
  const Icon = DOC_ICONS[type];
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    await act(async () => {
      for (const file of Array.from(files)) {
        const ext = "." + (file.name.split(".").pop() ?? "").toLowerCase();
        if (!ALLOWED_EXTENSIONS.includes(ext)) {
          throw new ApiError(415, `${file.name} isn't an image. Upload a photo or scan (JPG or PNG).`);
        }
        if (file.size > MAX_UPLOAD_BYTES) throw new ApiError(413, `${file.name} is larger than 20 MB.`);
        await uploadDocument(applicationId, type, file);
      }
    });
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  const fileInput = (
    <input
      ref={input}
      type="file"
      accept={ALLOWED_EXTENSIONS.join(",")}
      multiple
      disabled={busy}
      onChange={(e) => upload(e.target.files)}
      className="sr-only"
      tabIndex={-1}
      aria-label={`Upload ${DOC_TYPE_LABELS[type]}`}
    />
  );

  return (
    <li
      className={`px-5 py-4 transition-colors ${dragging ? "bg-primary-soft" : ""}`}
      onDragOver={(e) => {
        if (locked) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        if (locked) return;
        e.preventDefault();
        setDragging(false);
        upload(e.dataTransfer.files);
      }}
    >
      <div className="flex items-center gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${SLOT_STYLE[state]}`}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{DOC_TYPE_LABELS[type]}</p>
          <p className="text-xs text-text-3">{DOC_HINTS[type]}</p>
        </div>
        <span className={`text-xs font-medium ${state === "done" ? "text-ok" : state === "problem" ? "text-warn" : "text-text-3"}`}>
          {SLOT_WORDS[state]}
        </span>
      </div>

      {mine.length === 0 && !locked && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-dashed border-border-strong px-4 py-4">
          <p className="text-sm text-text-2">{busy ? "Uploading…" : "Drop a photo or scan here, JPG or PNG up to 20 MB"}</p>
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn-primary px-3 py-1.5">
            <UploadIcon className="h-4 w-4" />
            Upload {lower(DOC_TYPE_LABELS[type])}
          </button>
          {fileInput}
        </div>
      )}

      {mine.length > 0 && (
        <ul className="mt-3 space-y-2">
          {mine.map((d) => (
            <DocRow key={d.id} d={d} locked={locked} act={act} />
          ))}
          {!locked && (
            <li>
              <button
                type="button"
                disabled={busy}
                onClick={() => input.current?.click()}
                className="inline-flex items-center gap-1.5 rounded text-sm text-primary hover:underline disabled:text-text-3"
              >
                <PlusIcon className="h-4 w-4" />
                {busy ? "Uploading…" : `Add another ${lower(DOC_TYPE_LABELS[type])}`}
              </button>
              {fileInput}
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

function DocRow({ d, locked, act }: { d: DocumentSummary; locked: boolean; act: Act }) {
  const reading = IN_PROGRESS.has(d.status);
  return (
    <li className="flex items-center gap-3 rounded-lg border border-border bg-bg px-3 py-2">
      <Link
        href={`/documents/${d.id}`}
        className={`relative h-14 w-11 shrink-0 overflow-hidden rounded border border-border bg-surface ${reading ? "scanning" : ""}`}
        aria-label={`Open ${DOC_TYPE_LABELS[d.doc_type]} ${d.original_filename}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- our own API, thumbnails only */}
        <img src={documentImageUrl(d.id)} alt="" className="h-full w-full object-cover object-top" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-text">{d.original_filename}</p>
        <p className="text-xs">
          {reading ? (
            <span className="text-primary">The model is reading it…</span>
          ) : d.open_flags > 0 && d.status !== "approved" ? (
            <span className="text-warn">
              {d.open_flags} value{d.open_flags > 1 ? "s" : ""} to check
            </span>
          ) : d.status === "failed" ? (
            <Link href={`/documents/${d.id}`} className="text-bad underline">
              Couldn&apos;t be read. See why
            </Link>
          ) : (
            <span className="text-text-3">Uploaded {formatTime(d.created_at)}</span>
          )}
        </p>
      </div>
      <StatusBadge status={d.status} />
      {/* A misread document can be read again; it replaces the values (and any fixes) on it. */}
      {(d.status === "failed" || d.status === "needs_review") && !locked && (
        <button
          onClick={() => act(() => reprocessDocument(d.id))}
          className="btn-quiet px-3 py-1.5"
          title="Ask the model to read this document again"
        >
          Read again
        </button>
      )}
      {REVIEWABLE.has(d.status) && !locked ? (
        <Link href={`/documents/${d.id}`} className="btn-primary px-3 py-1.5">
          Check
        </Link>
      ) : (
        !reading &&
        d.status !== "failed" && (
          <Link href={`/documents/${d.id}`} className="btn-quiet px-3 py-1.5">
            View
          </Link>
        )
      )}
    </li>
  );
}

// ---------- Checks across documents ----------

const CHECKS: { rule: string; label: string; needs: (types: Set<DocType>, n: number) => boolean }[] = [
  { rule: "cid_mismatch", label: "Same CID number on every document", needs: (_, n) => n >= 2 },
  { rule: "name_mismatch", label: "Same name on every document", needs: (_, n) => n >= 2 },
  {
    rule: "employer_mismatch",
    label: "Same employer on payslip and certificate",
    needs: (t) => t.has("payslip") && t.has("salary_certificate"),
  },
  {
    rule: "salary_mismatch",
    label: "Salary matches on payslip and certificate",
    needs: (t) => t.has("payslip") && t.has("salary_certificate"),
  },
  { rule: "missing_document", label: "CID card and payslip both provided", needs: () => true },
];

function ChecksPanel({ app }: { app: Application }) {
  // Only documents the model has finished reading (and that weren't rejected) take part in the checks.
  const read = app.documents.filter((d) => !IN_PROGRESS.has(d.status) && d.status !== "failed" && d.status !== "rejected");
  const types = new Set(read.map((d) => d.doc_type));
  const problems = app.checks.filter((c) => c.severity === "error").length;

  return (
    <section className="card" aria-labelledby="checks-heading">
      <div className="flex items-start justify-between gap-2 border-b border-border px-5 py-4">
        <div>
          <h2 id="checks-heading" className="font-semibold">
            Do the documents agree?
          </h2>
          <p className="text-sm text-text-2">Each document is compared with the others.</p>
        </div>
        {problems > 0 && (
          <span className="shrink-0 rounded-full bg-bad-soft px-2 py-0.5 text-xs font-medium text-bad">
            {problems} mismatch{problems > 1 ? "es" : ""}
          </span>
        )}
      </div>
      <ul className="space-y-3 px-5 py-4">
        {CHECKS.map((c) => {
          const found = app.checks.filter((x) => x.rule === c.rule);
          const ran = c.needs(types, read.length);
          return <CheckRow key={c.rule} label={c.label} found={found} ran={ran || found.length > 0} />;
        })}
      </ul>
    </section>
  );
}

function CheckRow({ label, found, ran }: { label: string; found: Check[]; ran: boolean }) {
  const worst = found.some((c) => c.severity === "error") ? "bad" : found.length ? "warn" : ran ? "ok" : "idle";
  const mark = {
    ok: { Icon: CheckIcon, cls: "bg-ok text-white" },
    warn: { Icon: AlertIcon, cls: "bg-warn text-white" },
    bad: { Icon: XIcon, cls: "bg-bad text-white" },
    idle: { Icon: null, cls: "border border-dashed border-border-strong" },
  }[worst];
  return (
    <li className="flex gap-3">
      <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${mark.cls}`}>
        {mark.Icon && <mark.Icon className="h-3 w-3" />}
      </span>
      <div className="min-w-0 text-sm">
        <p className={worst === "idle" ? "text-text-3" : "text-text"}>
          {label}
          {worst === "idle" && <span className="text-xs"> (waiting for documents)</span>}
        </p>
        {found.map((c, i) => (
          <p key={i} className={`mt-0.5 text-xs ${c.severity === "error" ? "text-bad" : "text-warn"}`}>
            {c.message}
          </p>
        ))}
      </div>
    </li>
  );
}

// ---------- Decision ----------

function ApprovePanel({ app, act }: { app: Application; act: Act }) {
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  const active = app.documents.filter((d) => d.status !== "rejected");
  const undecided = active.filter((d) => d.status !== "approved");
  const canApprove = active.length > 0 && undecided.length === 0;
  const canApproveDocs = canApprove;
  const errors = app.checks.filter((c) => c.severity === "error");
  const failed = (app.eligibility?.rules ?? []).filter((r) => r.status === "fail");
  const highRisk = app.rating?.risk === "high";
  const problems = [
    ...errors.map((c) => c.message),
    ...failed.map((r) => `Fails a lending rule: ${r.message}`),
    ...(highRisk && app.rating ? [`High repayment risk (score ${app.rating.score}/100)`] : []),
  ];
  const ready = canApproveDocs && !!app.loan;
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
    const result: { needsReason: boolean } = { needsReason: false };
    const ok = await act(async () => {
      try {
        await approveApplication(app.id, body);
      } catch (e) {
        // 409 + open cross-document problems: let the officer approve anyway, with a reason for the audit log.
        if (!overrideReason && e instanceof ApiError && e.status === 409 && problems.length > 0) {
          result.needsReason = true;
          return;
        }
        throw e;
      }
    });
    if (result.needsReason) setConfirming(true);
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
      <button onClick={() => approve()} disabled={!ready} className="btn-approve mt-3 w-full py-2.5">
        <CheckIcon className="h-4 w-4" />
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
            <button disabled={!reason.trim()} className="btn-danger">
              Approve with this reason
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}

function ApprovedPanel({ app }: { app: Application }) {
  return (
    <section className="rounded-xl border border-ok-line bg-ok-soft px-5 py-4 text-sm">
      <h2 className="flex items-center gap-2 font-semibold text-ok">
        <CheckIcon className="h-4 w-4" />
        Application approved
      </h2>
      <p className="mt-1 text-text-2">
        Signed off by <span className="font-medium text-text">{app.approved_by}</span> on {formatTime(app.approved_at)}.
      </p>
      {app.decision_note && <p className="mt-2 border-l-2 border-ok-line pl-3 text-text-2">{app.decision_note}</p>}
    </section>
  );
}

function ExportButtons({ app, onError }: { app: Application; onError: (m: string) => void }) {
  const run = (format: "json" | "csv") => downloadExport(app, format).catch((e) => onError((e as Error).message));
  return (
    <div className="flex items-center gap-2">
      <button onClick={() => run("csv")} className="btn-primary">
        <DownloadIcon className="h-4 w-4" />
        Download for Excel
      </button>
      <button onClick={() => run("json")} className="btn-quiet">
        Download JSON
      </button>
    </div>
  );
}

// ---------- Audit trail ----------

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

function AuditTrail({ applicationId, version }: { applicationId: string; version: number }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Audit[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    getAudit(applicationId)
      .then((r) => !cancelled && setRows(r))
      .catch((e) => !cancelled && setError((e as Error).message));
    return () => {
      cancelled = true;
    };
  }, [open, applicationId, version]);

  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)} className="card group">
      <summary className="flex list-none items-center justify-between px-5 py-4">
        <span>
          <span className="block font-semibold">Audit trail</span>
          <span className="block text-sm text-text-2">Every action, who did it and when</span>
        </span>
        <span aria-hidden className="text-text-3 transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      <div className="border-t border-border px-5 py-4 text-sm">
        {error ? (
          <p className="text-bad">{error}</p>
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

/** "Salary certificate" → "salary certificate", but keep "CID card". */
const lower = (s: string) => s.replace(/^[A-Z][a-z]/, (c) => c.toLowerCase());

function formatTime(iso: string | null | undefined) {
  return iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
}
