"use client";

import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Alert, ImageViewer, StatusBadge } from "@/src/components/ui";
import { routes } from "@/src/config/routes";
import { ApiError } from "@/src/lib/api-client";
import { useApplication } from "@/src/features/applications/hooks/useApplication";
import { useAction } from "@/src/features/shared/hooks/useAction";
import { documentImageUrl } from "./api/documents";
import { useDocument } from "./hooks/useDocument";
import { useReprocessDocument } from "./hooks/useReprocessDocument";
import { useReviewDocument } from "./hooks/useReviewDocument";
import {
  DOC_TYPE_LABELS,
  docLabel,
  IN_PROGRESS,
  REVIEWABLE,
  type DocumentOut,
  type DocumentSummary,
  type Flag,
} from "./types/document";
import { DecisionPanel } from "./ui/DecisionPanel";
import { FieldRow, FlagItem } from "./ui/FieldRow";

/** Screen 3: one document. The original on the left, what the model read (and what it doubts) on the right. */
export function DocumentReviewPage({ id }: { id: string }) {
  const { data: doc, error: docError, isPending } = useDocument(id);
  const { data: app, error: appError } = useApplication(doc?.application_id);

  if (isPending || (doc && !app && !appError)) return <p className="text-sm text-text-3">Loading the document…</p>;
  const loadError = docError ?? appError;
  if (!doc || !app) {
    return (
      <div className="space-y-4">
        <Link href={routes.home} className="inline-flex items-center gap-1 text-sm text-text-2 hover:text-primary">
          <ChevronLeft className="h-4 w-4" />
          All applications
        </Link>
        <Alert
          message={
            loadError instanceof ApiError && loadError.status === 404
              ? "This document doesn't exist."
              : `Couldn't load the document. ${loadError?.message ?? ""}`
          }
        />
      </div>
    );
  }
  return <DocumentReview doc={doc} app={app} />;
}

function DocumentReview({
  doc,
  app,
}: {
  doc: DocumentOut;
  app: NonNullable<ReturnType<typeof useApplication>["data"]>;
}) {
  const { error, setError, run } = useAction();
  const review = useReviewDocument(doc.id);
  const reprocess = useReprocessDocument();

  const reading = IN_PROGRESS.has(doc.status);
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
  const labelOf = (d: DocumentSummary) =>
    app.checklist.find((c) => c.document_ids.includes(d.id))?.label ?? DOC_TYPE_LABELS[d.doc_type];
  const index = docs.findIndex((d) => d.id === doc.id);
  const prev = index > 0 ? docs[index - 1] : null;
  const next = index >= 0 && index < docs.length - 1 ? docs[index + 1] : null;
  const nextToReview = [...docs.slice(index + 1), ...docs.slice(0, Math.max(index, 0))].find((d) =>
    REVIEWABLE.has(d.status),
  );

  const resolve = (flagId: number, note?: string) => run(() => review.resolve.mutateAsync({ flagId, note }));

  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link href={routes.application(app.id)} className="inline-flex items-center gap-1 text-text-2 hover:text-primary">
          <ChevronLeft className="h-4 w-4" />
          <span className="font-medium text-text">{app.applicant_name || "Application"}</span>
          {app.reference && <span className="text-text-3">({app.reference})</span>}
        </Link>
        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
          <Pager doc={prev} name={prev && labelOf(prev)} label="Previous document" Icon={ChevronLeft} />
          <span className="px-2 text-xs text-text-3">
            Document {index + 1} of {docs.length}
          </span>
          <Pager doc={next} name={next && labelOf(next)} label="Next document" Icon={ChevronRight} />
        </div>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div className="h-[60vh] lg:sticky lg:top-4 lg:h-[calc(100vh-9rem)]">
          <ImageViewer src={documentImageUrl(doc.id)} alt={doc.original_filename} scanning={reading} />
        </div>

        <div className="space-y-4">
          <header className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight">{docLabel(doc)}</h1>
              {doc.doc_type === "other" && doc.status === "ready" ? (
                <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-medium text-text-2">To check</span>
              ) : (
                <StatusBadge status={doc.status} />
              )}
            </div>
            <p className="text-sm text-text-2">
              {reading
                ? "The model is reading this document."
                : doc.fields.length > 0
                  ? summary(doc.fields.length, openFlags, doc.ocr_seconds)
                  : doc.original_filename}
            </p>
          </header>

          {doc.doc_type === "other" && !decided && (
            <p className="rounded-lg border border-primary-line bg-primary-soft px-3 py-2 text-sm text-text">
              The AI doesn&apos;t read this kind of document. Look through the image, then approve it if it is what the
              bank asked for, or reject it with a note.
            </p>
          )}

          {error && <Alert message={error} onClose={() => setError(null)} className="px-3 py-2" />}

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
                <button
                  onClick={() => run(() => reprocess.mutateAsync(doc.id))}
                  disabled={reprocess.isPending}
                  className="btn-quiet"
                >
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
                    onSave={(value) => run(() => review.correct.mutateAsync({ name: f.name, value }))}
                    onResolve={resolve}
                  />
                ))}
              </div>
            </section>
          )}

          {otherFlags.length > 0 && (
            <section className="card space-y-2 px-5 py-4">
              <h2 className="font-semibold">Other checks</h2>
              {otherFlags.map((flag) => (
                <FlagItem key={flag.id} flag={flag} editable={editable} onResolve={(note) => resolve(flag.id, note)} />
              ))}
            </section>
          )}

          <DecisionPanel
            doc={doc}
            editable={editable}
            canReopen={decided && !appLocked}
            openErrors={openErrors.length}
            onApprove={(note) => run(() => review.approve.mutateAsync(note))}
            onReject={(note) => run(() => review.reject.mutateAsync(note))}
            onReopen={() => run(() => review.reopen.mutateAsync())}
          />

          {decided && (
            <Link
              href={nextToReview ? routes.document(nextToReview.id) : routes.application(app.id)}
              className="btn-primary w-full"
            >
              {nextToReview
                ? `Review the next document: ${labelOf(nextToReview)}`
                : "All documents decided. Back to the application"}
            </Link>
          )}

          {doc.page_text && (
            <details className="card group">
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
                <span>
                  <span className="block font-semibold">Full page text</span>
                  <span className="block text-xs text-text-3">Everything the model read, used to double-check each field</span>
                </span>
                <ChevronRight aria-hidden className="h-4 w-4 text-text-3 transition-transform group-open:rotate-90" />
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

function Pager({
  doc,
  name,
  label,
  Icon,
}: {
  doc: DocumentSummary | null;
  name: string | null;
  label: string;
  Icon: LucideIcon;
}) {
  if (!doc)
    return (
      <span aria-hidden className="grid h-7 w-7 place-items-center rounded-md text-border-strong">
        <Icon className="h-4 w-4" />
      </span>
    );
  return (
    <Link
      href={routes.document(doc.id)}
      title={`${label}: ${name}`}
      aria-label={`${label}: ${name}`}
      className="grid h-7 w-7 place-items-center rounded-md text-text-2 hover:bg-bg hover:text-primary"
    >
      <Icon className="h-4 w-4" />
    </Link>
  );
}
