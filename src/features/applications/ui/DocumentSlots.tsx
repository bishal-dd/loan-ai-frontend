"use client";

import { Plus, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { StatusBadge } from "@/src/components/ui";
import { routes } from "@/src/config/routes";
import { cn } from "@/src/lib/cn";
import { formatTime, lowerFirst } from "@/src/lib/format";
import type { Run } from "@/src/features/shared/hooks/useAction";
import { documentImageUrl } from "@/src/features/documents/api/documents";
import { useReprocessDocument } from "@/src/features/documents/hooks/useReprocessDocument";
import {
  ALLOWED_EXTENSIONS,
  DOC_TYPE_LABELS,
  IN_PROGRESS,
  REQUIRED_DOCS,
  REVIEWABLE,
  type DocType,
  type DocumentSummary,
} from "@/src/features/documents/types/document";
import { useUploadDocuments } from "../hooks/useUploadDocuments";
import { DOC_ICONS, slotState, SLOT_WORDS, type SlotState } from "./DocChecklist";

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

/** One slot per required document: upload, see how reading went, open it to check. */
export function DocumentSlots({
  applicationId,
  docs,
  locked,
  run,
}: {
  applicationId: string;
  docs: DocumentSummary[];
  locked: boolean;
  run: Run;
}) {
  return (
    <section className="card" aria-labelledby="docs-heading">
      <div className="border-b border-border px-5 py-4">
        <h2 id="docs-heading" className="font-semibold">
          Documents
        </h2>
        <p className="text-sm text-text-2">Upload each one; the model reads it in about 10 seconds.</p>
      </div>
      <ul className="divide-y divide-border">
        {REQUIRED_DOCS.map((t) => (
          <DocSlot key={t} type={t} docs={docs} applicationId={applicationId} locked={locked} run={run} />
        ))}
      </ul>
    </section>
  );
}

function DocSlot({
  type,
  docs,
  applicationId,
  locked,
  run,
}: {
  type: DocType;
  docs: DocumentSummary[];
  applicationId: string;
  locked: boolean;
  run: Run;
}) {
  const mine = docs.filter((d) => d.doc_type === type);
  const state = slotState(docs, type);
  const Icon = DOC_ICONS[type];
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const uploads = useUploadDocuments(applicationId);
  const busy = uploads.isPending;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    await run(() => uploads.mutateAsync({ type, files: Array.from(files) }));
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
      className={cn("px-5 py-4 transition-colors", dragging && "bg-primary-soft")}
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
        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-lg", SLOT_STYLE[state])}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{DOC_TYPE_LABELS[type]}</p>
          <p className="text-xs text-text-3">{DOC_HINTS[type]}</p>
        </div>
        <span
          className={cn(
            "text-xs font-medium",
            state === "done" ? "text-ok" : state === "problem" ? "text-warn" : "text-text-3",
          )}
        >
          {SLOT_WORDS[state]}
        </span>
      </div>

      {mine.length === 0 && !locked && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-dashed border-border-strong px-4 py-4">
          <p className="text-sm text-text-2">{busy ? "Uploading…" : "Drop a photo or scan here, JPG or PNG up to 20 MB"}</p>
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn-primary px-3 py-1.5">
            <Upload className="h-4 w-4" />
            Upload {lowerFirst(DOC_TYPE_LABELS[type])}
          </button>
          {fileInput}
        </div>
      )}

      {mine.length > 0 && (
        <ul className="mt-3 space-y-2">
          {mine.map((d) => (
            <DocRow key={d.id} d={d} locked={locked} run={run} />
          ))}
          {!locked && (
            <li>
              <button
                type="button"
                disabled={busy}
                onClick={() => input.current?.click()}
                className="inline-flex items-center gap-1.5 rounded text-sm text-primary hover:underline disabled:text-text-3"
              >
                <Plus className="h-4 w-4" />
                {busy ? "Uploading…" : `Add another ${lowerFirst(DOC_TYPE_LABELS[type])}`}
              </button>
              {fileInput}
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

function DocRow({ d, locked, run }: { d: DocumentSummary; locked: boolean; run: Run }) {
  const reading = IN_PROGRESS.has(d.status);
  const reprocess = useReprocessDocument();
  return (
    <li className="flex items-center gap-3 rounded-lg border border-border bg-bg px-3 py-2">
      <Link
        href={routes.document(d.id)}
        className={cn(
          "relative h-14 w-11 shrink-0 overflow-hidden rounded border border-border bg-surface",
          reading && "scanning",
        )}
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
            <Link href={routes.document(d.id)} className="text-bad underline">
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
          onClick={() => run(() => reprocess.mutateAsync(d.id))}
          disabled={reprocess.isPending}
          className="btn-quiet px-3 py-1.5"
          title="Ask the model to read this document again"
        >
          Read again
        </button>
      )}
      {REVIEWABLE.has(d.status) && !locked ? (
        <Link href={routes.document(d.id)} className="btn-primary px-3 py-1.5">
          Check
        </Link>
      ) : (
        !reading &&
        d.status !== "failed" && (
          <Link href={routes.document(d.id)} className="btn-quiet px-3 py-1.5">
            View
          </Link>
        )
      )}
    </li>
  );
}
