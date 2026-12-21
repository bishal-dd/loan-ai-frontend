"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import {
  ALLOWED_EXTENSIONS,
  ApiError,
  approveApplication,
  DOC_TYPE_LABELS,
  downloadExport,
  getApplication,
  getAudit,
  MAX_UPLOAD_BYTES,
  reprocessDocument,
  uploadDocument,
  type Application,
  type Audit,
  type DocType,
  type DocumentSummary,
} from "@/lib/api";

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

  // Poll while the model is still reading a document (≈5–10 s each with the real model, instant in mock mode).
  // Polling the whole application (not each document) also refreshes the cross-document checks and counts.
  const reading = app.documents.some((d) => IN_PROGRESS.has(d.status));
  useEffect(() => {
    if (!reading) return;
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, [reading, refresh]);

  const locked = app.status === "approved";

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{app.reference || app.id.slice(0, 8)}</h1>
            <StatusBadge status={app.status} />
          </div>
          <p className="mt-1 text-zinc-600">{app.applicant_name || "No applicant name"}</p>
          {locked && (
            <p className="mt-1 text-sm text-zinc-500">
              Approved by {app.approved_by} on {formatTime(app.approved_at)}
              {app.decision_note && <> · “{app.decision_note}”</>}
            </p>
          )}
        </div>
        {locked ? <ExportButtons app={app} onError={setError} /> : <ApprovePanel app={app} act={act} />}
      </div>

      {error && (
        <div className="flex items-start justify-between gap-4 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-600 hover:text-red-900" aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}

      {app.checks.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Cross-document checks</h2>
          <ul className="space-y-1">
            {app.checks.map((c, i) => (
              <li
                key={i}
                className={`rounded border px-3 py-2 text-sm ${
                  c.severity === "error"
                    ? "border-red-200 bg-red-50 text-red-800"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                <span className="font-medium">{c.severity === "error" ? "Error" : "Warning"}:</span> {c.message}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold">Documents</h2>
        {!locked && <UploadBox applicationId={app.id} act={act} />}
        <DocumentList docs={app.documents} locked={locked} act={act} />
      </section>

      <AuditTrail applicationId={app.id} version={auditVersion} />
    </div>
  );
}

type Act = (fn: () => Promise<unknown>) => Promise<boolean>;

function UploadBox({ applicationId, act }: { applicationId: string; act: Act }) {
  const [docType, setDocType] = useState<DocType>("cid_card");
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
          throw new ApiError(415, `${file.name}: only images are accepted (${ALLOWED_EXTENSIONS.join(", ")}).`);
        }
        if (file.size > MAX_UPLOAD_BYTES) throw new ApiError(413, `${file.name} is larger than 20 MB.`);
        await uploadDocument(applicationId, docType, file);
      }
    });
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        upload(e.dataTransfer.files);
      }}
      className={`flex flex-wrap items-center gap-3 rounded-lg border-2 border-dashed px-4 py-4 text-sm ${
        dragging ? "border-sky-400 bg-sky-50" : "border-zinc-300 bg-white"
      }`}
    >
      <label className="flex items-center gap-2">
        Document type
        <select
          value={docType}
          onChange={(e) => setDocType(e.target.value as DocType)}
          className="rounded border border-zinc-300 bg-white px-2 py-1.5"
        >
          {Object.entries(DOC_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <input
        ref={input}
        type="file"
        accept={ALLOWED_EXTENSIONS.join(",")}
        multiple
        disabled={busy}
        onChange={(e) => upload(e.target.files)}
        className="text-sm file:mr-3 file:rounded file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:font-medium file:text-white hover:file:bg-zinc-700"
      />
      <span className="text-zinc-500">{busy ? "Uploading…" : "or drop image files here"}</span>
    </div>
  );
}

function DocumentList({ docs, locked, act }: { docs: DocumentSummary[]; locked: boolean; act: Act }) {
  if (docs.length === 0) return <p className="text-zinc-500">No documents uploaded yet.</p>;
  return (
    <ul className="divide-y divide-zinc-100 rounded-lg bg-white shadow-sm">
      {docs.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
          <Link href={`/documents/${d.id}`} className="group">
            <span className="font-medium text-sky-700 group-hover:underline">{DOC_TYPE_LABELS[d.doc_type]}</span>
            <span className="ml-2 text-zinc-500">{d.original_filename}</span>
          </Link>
          <div className="flex items-center gap-3">
            {IN_PROGRESS.has(d.status) && <Spinner />}
            {d.open_flags > 0 && (
              <span className="text-zinc-500">
                {d.open_flags} open flag{d.open_flags > 1 ? "s" : ""}
              </span>
            )}
            <StatusBadge status={d.status} />
            {d.status === "failed" && !locked && (
              <button
                onClick={() => act(() => reprocessDocument(d.id))}
                className="rounded border border-zinc-300 px-2 py-1 hover:bg-zinc-50"
              >
                Reprocess
              </button>
            )}
            {REVIEWABLE.has(d.status) && !locked && (
              <Link
                href={`/documents/${d.id}`}
                className="rounded bg-zinc-900 px-2 py-1 font-medium text-white hover:bg-zinc-700"
              >
                Review
              </Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ApprovePanel({ app, act }: { app: Application; act: Act }) {
  const [note, setNote] = useState("");
  const [override, setOverride] = useState<{ message: string } | null>(null);
  const [reason, setReason] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  const active = app.documents.filter((d) => d.status !== "rejected");
  const undecided = active.filter((d) => d.status !== "approved");
  const canApprove = active.length > 0 && undecided.length === 0;
  const hint =
    app.documents.length === 0
      ? "Upload documents first"
      : active.length === 0
        ? "All documents are rejected"
        : undecided.length > 0
          ? `${undecided.length} document${undecided.length > 1 ? "s" : ""} still need${undecided.length > 1 ? "" : "s"} approve or reject`
          : null;

  useEffect(() => {
    if (override) dialog.current?.showModal();
    else dialog.current?.close();
  }, [override]);

  async function approve(overrideReason?: string) {
    const body = { note: note.trim() || undefined, override_reason: overrideReason };
    const result: { conflict: string | null } = { conflict: null };
    const ok = await act(async () => {
      try {
        await approveApplication(app.id, body);
      } catch (e) {
        // 409 + open cross-document errors: let the officer approve anyway, with a reason for the audit log.
        if (!overrideReason && e instanceof ApiError && e.status === 409 && app.checks.some((c) => c.severity === "error")) {
          result.conflict = e.message;
          return;
        }
        throw e;
      }
    });
    if (result.conflict) setOverride({ message: result.conflict });
    else if (ok) setOverride(null);
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note (optional)"
          disabled={!canApprove}
          className="w-56 rounded border border-zinc-300 bg-white px-2 py-1.5 text-sm disabled:bg-zinc-100"
        />
        <button
          onClick={() => approve()}
          disabled={!canApprove}
          className="rounded bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-300"
        >
          Approve application
        </button>
      </div>
      {hint && <p className="text-xs text-zinc-500">{hint}</p>}

      <dialog
        ref={dialog}
        onClose={() => setOverride(null)}
        className="m-auto w-full max-w-lg rounded-lg p-6 shadow-xl backdrop:bg-black/40"
      >
        <form
          method="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim()) approve(reason.trim());
          }}
          className="space-y-4 text-sm"
        >
          <h3 className="text-lg font-semibold">Approve anyway?</h3>
          <p className="rounded border border-red-200 bg-red-50 p-3 text-red-800">{override?.message}</p>
          <label className="block space-y-1">
            <span className="font-medium">Why is it safe to approve? (saved in the audit log)</span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              required
              autoFocus
              className="w-full rounded border border-zinc-300 px-2 py-1.5"
              placeholder="e.g. Name spelling differs only by transliteration; confirmed with applicant in person."
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOverride(null)} className="rounded border border-zinc-300 px-3 py-1.5">
              Cancel
            </button>
            <button
              disabled={!reason.trim()}
              className="rounded bg-red-700 px-3 py-1.5 font-medium text-white hover:bg-red-600 disabled:bg-zinc-300"
            >
              Approve anyway
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

function ExportButtons({ app, onError }: { app: Application; onError: (m: string) => void }) {
  const run = (format: "json" | "csv") => downloadExport(app, format).catch((e) => onError((e as Error).message));
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-zinc-500">Export</span>
      <button onClick={() => run("csv")} className="rounded border border-zinc-300 bg-white px-3 py-1.5 hover:bg-zinc-50">
        CSV
      </button>
      <button onClick={() => run("json")} className="rounded border border-zinc-300 bg-white px-3 py-1.5 hover:bg-zinc-50">
        JSON
      </button>
    </div>
  );
}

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
    <details onToggle={(e) => setOpen(e.currentTarget.open)} className="rounded-lg bg-white shadow-sm">
      <summary className="cursor-pointer px-4 py-3 font-semibold">Audit trail</summary>
      <div className="border-t border-zinc-100 px-4 py-3 text-sm">
        {error ? (
          <p className="text-red-700">{error}</p>
        ) : !rows ? (
          <p className="text-zinc-500">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="text-zinc-500">Nothing yet.</p>
        ) : (
          <table className="w-full">
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="align-top">
                  <td className="py-1 pr-4 whitespace-nowrap text-zinc-500">{formatTime(r.at)}</td>
                  <td className="py-1 pr-4 whitespace-nowrap">{r.actor}</td>
                  <td className="py-1 pr-4 whitespace-nowrap font-mono text-xs">{r.action}</td>
                  <td className="py-1 text-xs text-zinc-500">{r.details ? summarize(r.details) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </details>
  );
}

function Spinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-sky-200 border-t-sky-600" />;
}

function formatTime(iso: string | null | undefined) {
  return iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "";
}

function summarize(details: Record<string, unknown>) {
  return Object.entries(details)
    .filter(([, v]) => v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0))
    .map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
    .join(" · ");
}
