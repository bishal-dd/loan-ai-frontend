"use client";

import { Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Badge, Button, type Tone } from "@/src/components/ledger";
import { routes } from "@/src/config/routes";
import { cn } from "@/src/lib/cn";
import { formatDateTime } from "@/src/lib/format";
import type { Run } from "@/src/features/shared/hooks/useAction";
import { useReprocessDocument } from "@/src/features/documents/hooks/useReprocessDocument";
import {
  ALLOWED_EXTENSIONS,
  IN_PROGRESS,
  REVIEWABLE,
  type DocumentSummary,
} from "@/src/features/documents/types/document";
import { WHO_LABELS } from "@/src/features/products/types/product";
import { useUploadDocuments } from "../hooks/useUploadDocuments";
import type { ChecklistItem } from "../types/application";

type Row = {
  item: ChecklistItem;
  docs: DocumentSummary[];
  /** Lower comes first: unreadable, flagged, missing required documents, then things to check. */
  rank: number;
  badge: { label: string; tone: Tone };
  next: string;
  /** The document a "Check" button opens. */
  open: DocumentSummary | null;
};

/** One checklist item: where it stands and what the officer does next. Only what the API returns. */
export function checklistRow(item: ChecklistItem, all: DocumentSummary[]): Row {
  const docs = all.filter((d) => item.document_ids.includes(d.id));
  const active = docs.filter((d) => d.status !== "rejected");
  const failed = active.find((d) => d.status === "failed");
  const flagged = active.filter(
    (d) => d.status !== "approved" && d.open_flags > 0,
  );
  const toCheck = active.find((d) => REVIEWABLE.has(d.status)) ?? null;
  const flags = flagged.reduce((n, d) => n + d.open_flags, 0);

  // A next step only where it adds something to the badge (a count, a reason, when it's needed).
  switch (item.state) {
    case "problem":
      return failed
        ? {
            item,
            docs,
            rank: 0,
            badge: { label: "Can't read", tone: "neg" },
            open: failed,
            next: "Upload a better copy, or read it again",
          }
        : {
            item,
            docs,
            rank: 0.5,
            badge: { label: "Needs checking", tone: "caution" },
            open: flagged[0] ?? toCheck,
            next: `${flags} flagged value${flags === 1 ? "" : "s"}`,
          };
    case "missing":
      return item.required
        ? {
            item,
            docs,
            rank: 1,
            badge: { label: "Missing", tone: "caution" },
            open: null,
            next: "",
          }
        : {
            item,
            docs,
            rank: 4,
            badge: { label: "If needed", tone: "neutral" },
            open: null,
            next: item.note ?? "",
          };
    case "todo":
      return {
        item,
        docs,
        rank: 2,
        badge: { label: "To check", tone: "caution" },
        open: toCheck,
        next: item.ai_reads ? "" : "Compare with what the bank asked for",
      };
    case "reading":
      return {
        item,
        docs,
        rank: 3,
        badge: { label: "Reading", tone: "neutral" },
        open: null,
        next: "",
      };
    default:
      return {
        item,
        docs,
        rank: 5,
        badge: { label: "Approved", tone: "pos" },
        open: active[0] ?? null,
        next: "",
      };
  }
}

/** Missing and needs-checking items first; the product's own order within each group. */
export function sortedChecklist(
  checklist: ChecklistItem[],
  docs: DocumentSummary[],
  locked = false,
) {
  return checklist
    .map((item, i) => {
      const row = checklistRow(item, docs);
      // Once approved, nothing is left to do: unused "If needed" documents go to the end.
      if (locked && row.rank === 4) row.rank = 6;
      return { row, i };
    })
    .sort((a, b) => a.row.rank - b.row.rank || a.i - b.i)
    .map((x) => x.row);
}

/** The application's main content: every document the product asks for, what state it's in, what to do next. */
export function DocumentChecklist({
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
  const rows = sortedChecklist(checklist, docs, locked);
  const required = checklist.filter((c) => c.required);
  const uploaded = required.filter((c) => c.state !== "missing").length;

  return (
    <section
      aria-labelledby="docs-heading"
      className="rounded-panel border border-line bg-panel"
    >
      <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
        <h2 id="docs-heading" className="text-title font-semibold text-ink">
          Documents
        </h2>
        <p className="text-data text-ink-2">
          {uploaded} of {required.length} required uploaded
        </p>
      </div>
      {docs.length === 0 && !locked && (
        <p className="border-b border-line bg-page px-4 py-2.5 text-data text-ink-2">
          No documents yet. Upload each one below, or drop a photo or scan (JPG
          or PNG, up to 20 MB) onto its row.
        </p>
      )}
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <ChecklistRow
            key={r.item.key}
            row={r}
            applicationId={applicationId}
            locked={locked}
            run={run}
          />
        ))}
      </ul>
    </section>
  );
}

function ChecklistRow({
  row,
  applicationId,
  locked,
  run,
}: {
  row: Row;
  applicationId: string;
  locked: boolean;
  run: Run;
}) {
  const { item, docs, badge, next, open } = row;
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const uploads = useUploadDocuments(applicationId);
  const busy = uploads.isPending;

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    await run(() =>
      uploads.mutateAsync({ requirement: item.key, files: Array.from(files) }),
    );
    if (input.current) input.current.value = "";
  };

  return (
    <li
      id={`doc-${item.key}`}
      className={cn("px-4 py-2.5", dragging && "bg-accent-soft")}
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
      {/* Fixed columns, so badges, next steps and buttons line up on every row. */}
      {/* Fixed columns from small tablets up; on a phone: name and buttons, then badge, then next step. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1fr)_8rem_minmax(0,1fr)_11rem] sm:gap-y-0">
        <div className="min-w-0">
          <p className="text-data font-medium text-ink">
            {item.label}
            {item.required && (
              <>
                <span aria-hidden className="ml-0.5 text-ink-3">
                  *
                </span>
                <span className="sr-only"> (required)</span>
              </>
            )}
          </p>
          <p className="text-xs text-ink-3">
            {WHO_LABELS[item.who]},{" "}
            {item.ai_reads ? "read automatically" : "checked by you"}
          </p>
        </div>
        <div className="order-3 pt-px sm:order-none">
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </div>
        <p className="order-4 col-span-2 pt-px text-data text-ink-2 empty:hidden sm:order-none sm:col-span-1">
          {locked && item.state === "missing" && item.required
            ? "Not provided before approval"
            : next}
        </p>
        <div className="order-2 flex flex-wrap items-center justify-end gap-2 sm:order-none">
          {open && !locked && REVIEWABLE.has(open.status) && (
            <Link
              href={routes.document(open.id)}
              className="l-btn-secondary h-7 px-2.5 text-data"
            >
              Check
            </Link>
          )}
          {open && (locked || !REVIEWABLE.has(open.status)) && (
            <Link
              href={routes.document(open.id)}
              className="l-btn-secondary h-7 px-2.5 text-data"
            >
              {open.status === "failed" ? "See why" : "View"}
            </Link>
          )}
          {item.state !== "missing" && !locked && (
            <Button
              variant="ghost"
              loading={busy}
              onClick={() => input.current?.click()}
              className="h-7 px-2 text-data"
            >
              Add page
            </Button>
          )}
          {item.state === "missing" && !locked && (
            <Button
              id={`upload-${item.key}`}
              loading={busy}
              onClick={() => input.current?.click()}
              className="h-7 px-2.5 text-data"
            >
              <Upload aria-hidden className="h-3.5 w-3.5" />
              Upload
            </Button>
          )}
          <input
            ref={input}
            type="file"
            accept={ALLOWED_EXTENSIONS.join(",")}
            multiple
            disabled={busy || locked}
            onChange={(e) => upload(e.target.files)}
            className="sr-only"
            tabIndex={-1}
            aria-label={`Upload ${item.label}`}
          />
        </div>
      </div>

      {docs.length > 0 && (
        <ul className="mt-1.5 space-y-1 border-l border-line pl-3">
          {docs.map((d) => (
            <DocumentLine
              key={d.id}
              d={d}
              aiReads={item.ai_reads}
              locked={locked}
              run={run}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * One uploaded file of a checklist item: its name and when it was uploaded (the row's badge says its state),
 * and "Read again" for a misread one.
 */
function DocumentLine({
  d,
  aiReads,
  locked,
  run,
}: {
  d: DocumentSummary;
  aiReads: boolean;
  locked: boolean;
  run: Run;
}) {
  const reprocess = useReprocessDocument();
  return (
    <li className="flex flex-wrap items-baseline gap-x-2 text-xs">
      <Link
        href={routes.document(d.id)}
        className="min-w-0 text-ink-2 underline-offset-2 hover:text-accent hover:underline [overflow-wrap:anywhere]"
      >
        {d.original_filename}
      </Link>
      <span className="text-ink-3">
        Uploaded {formatDateTime(d.created_at)}
      </span>
      {aiReads &&
        (d.status === "failed" || d.status === "needs_review") &&
        !locked && (
          <button
            type="button"
            onClick={() => run(() => reprocess.mutateAsync(d.id))}
            disabled={reprocess.isPending}
            className="rounded-ctl font-medium text-accent underline-offset-2 hover:underline disabled:text-ink-3"
            title="Ask for the document to be read again; this replaces its values and any edits"
          >
            Read again
          </button>
        )}
    </li>
  );
}
