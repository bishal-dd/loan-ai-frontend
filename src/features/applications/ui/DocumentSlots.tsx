"use client";

import { Eye, Plus, Sparkles, Upload } from "lucide-react";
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
  IN_PROGRESS,
  REVIEWABLE,
  type DocumentSummary,
} from "@/src/features/documents/types/document";
import { WHO_LABELS, WHO_ORDER } from "@/src/features/products/types/product";
import type { ChecklistItem, SlotState } from "../types/application";
import { useUploadDocuments } from "../hooks/useUploadDocuments";
import { DOC_ICONS, SLOT_WORDS } from "./DocChecklist";

const SLOT_STYLE: Record<SlotState, string> = {
  missing: "bg-subtle text-text-3",
  reading: "bg-primary-soft text-primary",
  todo: "bg-subtle text-text-2",
  problem: "bg-warn-soft text-warn",
  done: "bg-ok-soft text-ok",
};

/** The product's documents, grouped by who they are about: upload, see how reading went, open each to check. */
export function DocumentSlots({
  applicationId,
  checklist,
  docs,
  locked,
  run,
}: {
  applicationId: string;
  checklist: ChecklistItem[];
  docs: DocumentSummary[];
  locked: boolean;
  run: Run;
}) {
  const groups = WHO_ORDER.map((who) => ({ who, items: checklist.filter((c) => c.who === who) })).filter(
    (g) => g.items.length > 0,
  );
  const required = checklist.filter((c) => c.required);
  const uploaded = required.filter((c) => c.state !== "missing").length;
  return (
    <section className="card" aria-labelledby="docs-heading">
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 id="docs-heading" className="font-semibold">
            Documents
          </h2>
          <p className="text-sm text-text-2">
            The model reads the ones marked <span className="font-medium text-primary">AI reads</span> in about 10
            seconds; you open and check the rest.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-subtle px-2 py-0.5 text-xs font-medium text-text-2">
          {uploaded} of {required.length} required
        </span>
      </div>
      {groups.map((g) => (
        <div key={g.who}>
          <h3 className="border-b border-border bg-subtle/60 px-5 py-1.5 text-xs font-medium text-text-2">
            {WHO_LABELS[g.who]}
          </h3>
          <ul className="divide-y divide-border">
            {g.items.map((item) => (
              <DocSlot key={item.key} item={item} docs={docs} applicationId={applicationId} locked={locked} run={run} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function DocSlot({
  item,
  docs,
  applicationId,
  locked,
  run,
}: {
  item: ChecklistItem;
  docs: DocumentSummary[];
  applicationId: string;
  locked: boolean;
  run: Run;
}) {
  const ids = new Set(item.document_ids);
  const mine = docs.filter((d) => ids.has(d.id));
  const state = item.state;
  const Icon = DOC_ICONS[item.doc_type];
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const uploads = useUploadDocuments(applicationId);
  const busy = uploads.isPending;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    await run(() => uploads.mutateAsync({ requirement: item.key, files: Array.from(files) }));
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
      aria-label={`Upload ${item.label}`}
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
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
            {item.label}
            {item.ai_reads ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-1.5 py-px text-[11px] font-medium text-primary">
                <Sparkles className="h-3 w-3" aria-hidden />
                AI reads
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-1.5 py-px text-[11px] font-medium text-text-2">
                <Eye className="h-3 w-3" aria-hidden />
                You check
              </span>
            )}
            {!item.required && <span className="text-xs font-normal text-text-3">If needed</span>}
          </p>
          {item.note && <p className="text-xs text-text-3">{item.note}</p>}
        </div>
        {mine.length === 0 && !locked && !item.required ? (
          <>
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn-quiet px-3 py-1.5">
              <Upload className="h-4 w-4" />
              {busy ? "Uploading…" : "Upload"}
            </button>
            {fileInput}
          </>
        ) : (
          <span
            className={cn(
              "text-xs font-medium",
              state === "done" ? "text-ok" : state === "problem" ? "text-warn" : "text-text-3",
            )}
          >
            {SLOT_WORDS[state]}
          </span>
        )}
      </div>

      {mine.length === 0 && !locked && item.required && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-dashed border-border-strong px-4 py-4">
          <p className="text-sm text-text-2">{busy ? "Uploading…" : "Drop a photo or scan here, JPG or PNG up to 20 MB"}</p>
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn-primary px-3 py-1.5">
            <Upload className="h-4 w-4" />
            Upload {lowerFirst(item.label)}
          </button>
          {fileInput}
        </div>
      )}

      {mine.length > 0 && (
        <ul className="mt-3 space-y-2">
          {mine.map((d) => (
            <DocRow key={d.id} d={d} label={item.label} aiReads={item.ai_reads} locked={locked} run={run} />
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
                {busy ? "Uploading…" : "Add another page"}
              </button>
              {fileInput}
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

function DocRow({
  d,
  label,
  aiReads,
  locked,
  run,
}: {
  d: DocumentSummary;
  label: string;
  aiReads: boolean;
  locked: boolean;
  run: Run;
}) {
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
        aria-label={`Open ${label} ${d.original_filename}`}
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
          ) : !aiReads && d.status === "ready" ? (
            <span className="text-text-2">Open it and check it yourself</span>
          ) : (
            <span className="text-text-3">Uploaded {formatTime(d.created_at)}</span>
          )}
        </p>
      </div>
      {/* "Looks good" means the AI's checks passed; nothing has checked an officer-only document yet */}
      {!aiReads && d.status === "ready" ? (
        <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-medium text-text-2">To check</span>
      ) : (
        <StatusBadge status={d.status} />
      )}
      {/* A misread document can be read again; it replaces the values (and any fixes) on it. */}
      {aiReads && (d.status === "failed" || d.status === "needs_review") && !locked && (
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
