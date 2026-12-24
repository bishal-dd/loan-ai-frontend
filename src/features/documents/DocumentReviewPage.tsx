"use client";

import { ChevronLeft, ChevronRight, Keyboard, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Alert, StatusPage } from "@/src/components/ui";
import { Badge, Button, Kbd, Modal, type Tone } from "@/src/components/ledger";
import { DocumentViewer } from "@/src/components/ledger/document-viewer";
import { routes } from "@/src/config/routes";
import { ApiError } from "@/src/lib/api-client";
import { cn } from "@/src/lib/cn";
import { useApplication } from "@/src/features/applications/hooks/useApplication";
import { useAction } from "@/src/features/shared/hooks/useAction";
import { useLeaveGuard } from "@/src/features/shared/hooks/useLeaveGuard";
import { documentImageUrl } from "./api/documents";
import { displayValue, fieldLabel, invalidInputMessage, mask, MASKED } from "./fields";
import { useDocument } from "./hooks/useDocument";
import { useFieldEdits } from "./hooks/useFieldEdits";
import { useReprocessDocument } from "./hooks/useReprocessDocument";
import { useReviewDocument } from "./hooks/useReviewDocument";
import { useUploadBetterCopy } from "./hooks/useUploadBetterCopy";
import {
  ALLOWED_EXTENSIONS,
  DOC_TYPE_LABELS,
  docLabel,
  IN_PROGRESS,
  REVIEWABLE,
  type DocStatus,
  type DocumentOut,
  type DocumentSummary,
} from "./types/document";
import { DecisionBar } from "./ui/DecisionBar";
import { FieldList, FlagNote } from "./ui/FieldList";

type App = NonNullable<ReturnType<typeof useApplication>["data"]>;

/** The document's state, in words. "Approved" only after the backend has saved the approval. */
const DOC_STATUS: Record<DocStatus, { label: string; tone: Tone }> = {
  queued: { label: "Waiting to be read", tone: "neutral" },
  processing: { label: "Reading", tone: "accent" },
  ready: { label: "Ready for review", tone: "neutral" },
  needs_review: { label: "Needs checking", tone: "caution" },
  approved: { label: "Approved", tone: "pos" },
  rejected: { label: "Rejected", tone: "neutral" },
  failed: { label: "Not read", tone: "neg" },
};

/**
 * Screen 3, the review workspace: the original document on the left, the extracted fields on the right.
 * From 1024 px wide the two sides scroll on their own inside the window and the decision bar stays at the
 * bottom of the fields panel; narrower, they stack.
 */
export function DocumentReviewPage({ id }: { id: string }) {
  const { data: doc, error: docError, isPending, refetch: refetchDoc } = useDocument(id);
  const { data: app, error: appError, refetch: refetchApp } = useApplication(doc?.application_id);

  if (isPending || (doc && !app && !appError)) return <WorkspaceSkeleton />;
  const loadError = docError ?? appError;
  if (!doc || !app) {
    const missing = loadError instanceof ApiError && loadError.status === 404;
    return missing ? (
      <StatusPage
        kind="missing"
        title="This document doesn't exist"
        message="It may have been deleted, or the link is wrong."
      />
    ) : (
      <StatusPage
        kind="error"
        title="The document couldn't be loaded"
        message={`The review service isn't answering (${loadError?.message ?? "unknown error"}). Check that the backend is running, then try again.`}
      >
        <Button variant="primary" onClick={() => (docError ? refetchDoc() : refetchApp())}>
          Try again
        </Button>
      </StatusPage>
    );
  }
  return <Workspace doc={doc} app={app} />;
}

function Workspace({ doc, app }: { doc: DocumentOut; app: App }) {
  const { error, setError, run } = useAction();
  const review = useReviewDocument(doc.id);
  const reprocess = useReprocessDocument();
  const edits = useFieldEdits(
    doc.fields,
    (name, value) => review.correct.mutateAsync({ name, value }),
    (name) => invalidInputMessage(name, fieldLabel(doc.doc_type, name)),
  );
  const router = useRouter();
  const betterCopy = useUploadBetterCopy(app.id);
  const filePicker = useRef<HTMLInputElement>(null);
  const guard = useLeaveGuard(edits.unsaved.length > 0);
  const [showKeys, setShowKeys] = useState(false);

  const reading = IN_PROGRESS.has(doc.status);
  const appLocked = app.status === "approved" || app.status === "rejected";
  const editable = !appLocked && REVIEWABLE.has(doc.status);
  const officerChecks = doc.doc_type === "other";

  const fieldNames = new Set(doc.fields.map((f) => f.name));
  const docFlags = doc.flags.filter((f) => !f.field_name || !fieldNames.has(f.field_name));
  const openFieldFlags = (name: string) => doc.flags.filter((f) => f.field_name === name && !f.resolved);
  const missing = doc.fields.filter((f) => !f.final_value).length;
  const checking = doc.fields.filter((f) => f.final_value && openFieldFlags(f.name).length).length;
  const calculated = doc.fields.filter((f) => f.calculation && !f.corrected).length;
  const edited = doc.fields.filter((f) => f.corrected);
  const labelFor = (name: string) => fieldLabel(doc.doc_type, name);
  const shownValue = (name: string, v: string | null | undefined) =>
    v ? (MASKED.has(name) ? mask(v) : displayValue(name, v)) : "";
  // What blocks approval, counted per field (a field with two red flags is one thing to deal with).
  const redFields = new Set(
    doc.flags.filter((f) => !f.resolved && f.severity === "error" && f.field_name && fieldNames.has(f.field_name)).map((f) => f.field_name),
  );
  const redDocChecks = docFlags.filter((f) => !f.resolved && f.severity === "error").length;
  const attention = new Set([...redFields, ...edits.unsaved]).size + redDocChecks;
  const warnings = doc.flags
    .filter((f) => !f.resolved && f.severity === "warning")
    .map((f) =>
      f.field_name && f.message.startsWith(f.field_name)
        ? labelFor(f.field_name) + f.message.slice(f.field_name.length)
        : f.message,
    );

  /** Focus the next field (or document check) that blocks approval, after the last one jumped to; wraps round. */
  const lastJump = useRef<HTMLElement | null>(null);
  const jumpToNext = () => {
    const targets = [...document.querySelectorAll<HTMLElement>("[data-attention='true']")];
    if (!targets.length) return;
    const at = lastJump.current ? targets.indexOf(lastJump.current) : -1;
    const next = targets[(at + 1) % targets.length];
    lastJump.current = next;
    next.scrollIntoView({ block: "nearest" });
    next.focus();
  };

  // Where this document sits: in the application (documents) and in its checklist item (pages).
  const docs = app.documents;
  const labelOf = (d: DocumentSummary) =>
    app.checklist.find((c) => c.document_ids.includes(d.id))?.label ?? DOC_TYPE_LABELS[d.doc_type];
  const index = docs.findIndex((d) => d.id === doc.id);
  const prev = index > 0 ? docs[index - 1] : null;
  const next = index >= 0 && index < docs.length - 1 ? docs[index + 1] : null;
  const pages = app.checklist.find((c) => c.document_ids.includes(doc.id))?.document_ids ?? [doc.id];
  const page = pages.indexOf(doc.id);
  const nextToReview = [...docs.slice(index + 1), ...docs.slice(0, Math.max(index, 0))].find((d) =>
    REVIEWABLE.has(d.status),
  );
  const label = docLabel(doc);
  const status =
    officerChecks && doc.status === "ready" ? { label: "To check", tone: "neutral" as Tone } : DOC_STATUS[doc.status];

  return (
    <div className="flex flex-col bg-page lg:h-workspace">
      {/* Workspace bar: back to the application, which document this is, move between documents. */}
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-line bg-panel px-4">
        <Link
          href={routes.application(app.id)}
          className="inline-flex min-w-0 items-center gap-1.5 rounded-ctl text-body text-ink-2 hover:text-accent"
        >
          <ChevronLeft aria-hidden className="h-4 w-4 shrink-0" />
          <span className="truncate font-medium text-ink">{app.applicant_name || "Application"}</span>
          {app.reference && <span className="shrink-0 whitespace-nowrap tabular-nums text-ink-3">{app.reference}</span>}
        </Link>
        <span aria-hidden className="hidden h-5 w-px bg-line md:block" />
        <span className="hidden truncate text-body text-ink-2 md:inline">{app.product.name}</span>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Pager doc={prev} name={prev && labelOf(prev)} label="Previous document" Icon={ChevronLeft} />
          <span className="px-1 text-data tabular-nums text-ink-2">
            Document {index + 1} of {docs.length}
          </span>
          <Pager doc={next} name={next && labelOf(next)} label="Next document" Icon={ChevronRight} />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* The original document. */}
        <div className="h-[60vh] min-w-0 border-line lg:h-auto lg:flex-1 lg:border-r">
          <DocumentViewer
            src={documentImageUrl(doc.id)}
            alt={`${label} uploaded as ${doc.original_filename}`}
            toolbarEnd={
              pages.length > 1 ? (
                <>
                  <Pager
                    doc={page > 0 ? { id: pages[page - 1] } : null}
                    name={`page ${page}`}
                    label="Previous page"
                    Icon={ChevronLeft}
                  />
                  <span className="text-data tabular-nums text-ink-2">
                    Page {page + 1} of {pages.length}
                  </span>
                  <Pager
                    doc={page < pages.length - 1 ? { id: pages[page + 1] } : null}
                    name={`page ${page + 2}`}
                    label="Next page"
                    Icon={ChevronRight}
                  />
                </>
              ) : (
                <span className="px-1 text-data text-ink-2">Page 1 of 1</span>
              )
            }
          />
        </div>

        {/* What was extracted, and the decision. */}
        <aside
          aria-label="Extracted details"
          className="flex min-h-0 w-full flex-col bg-panel lg:w-2/5 lg:max-w-[720px] lg:min-w-[440px]"
        >
          <header className="shrink-0 space-y-2 border-b border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <h1 className="min-w-0 truncate text-heading font-semibold" title={label}>
                {label}
              </h1>
              <Badge tone={status.tone}>{status.label}</Badge>
              <Button
                variant="ghost"
                className="ml-auto h-7 px-2 text-data"
                aria-expanded={showKeys}
                aria-controls="shortcuts"
                onClick={() => setShowKeys((v) => !v)}
              >
                <Keyboard aria-hidden className="h-3.5 w-3.5" />
                Shortcuts
              </Button>
            </div>
            <p className="text-data text-ink-2">
              {reading
                ? "The document is being read. Details appear here when it's done."
                : officerChecks
                  ? "Nothing is extracted from this kind of document."
                  : doc.fields.length > 0
                    ? summary(doc.fields.length, missing, checking, calculated, edited.length)
                    : doc.original_filename}
            </p>
            {showKeys && (
              <dl
                id="shortcuts"
                className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 rounded-ctl border border-line bg-page px-3 py-2 text-data text-ink-2"
              >
                <dt className="flex gap-1">
                  <Kbd>↑</Kbd>
                  <Kbd>↓</Kbd>
                </dt>
                <dd>Move between fields</dd>
                <dt>
                  <Kbd>Enter</Kbd>
                </dt>
                <dd>Edit the selected field; Enter again saves</dd>
                <dt>
                  <Kbd>Esc</Kbd>
                </dt>
                <dd>Cancel the edit</dd>
                <dt className="flex gap-1">
                  <Kbd>Ctrl</Kbd>
                  <Kbd>scroll</Kbd>
                </dt>
                <dd>Zoom the document (Cmd on a Mac, or pinch)</dd>
              </dl>
            )}
          </header>

          {error && (
            <div className="shrink-0 border-b border-line px-4 py-2">
              <Alert message={error} onClose={() => setError(null)} className="px-3 py-2" />
            </div>
          )}

          {/* Scrolls on its own; the decision bar is below it in the layout, so it never covers a field. */}
          <div data-scroll className="min-h-0 flex-1 overflow-y-auto">
            {reading && <ReadingState />}

            {doc.status === "failed" && (
              <div className="space-y-3 px-4 py-4">
                <div className="rounded-panel border border-neg-line bg-neg-soft px-3 py-2.5 text-data text-neg">
                  <p className="font-semibold">This document couldn&apos;t be read, so nothing was extracted.</p>
                  <p className="mt-0.5">
                    Upload a clear photo or scan of the whole page, or try reading this copy again.
                  </p>
                </div>
                {doc.error && (
                  <details className="text-xs text-ink-3">
                    <summary className="cursor-pointer text-ink-2">Technical detail for IT support</summary>
                    <p className="mt-1 font-mono [overflow-wrap:anywhere]">{doc.error}</p>
                  </details>
                )}
                {!appLocked && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      loading={betterCopy.isPending}
                      onClick={() => filePicker.current?.click()}
                      disabled={!doc.requirement}
                    >
                      Upload a better copy
                    </Button>
                    <Button loading={reprocess.isPending} onClick={() => run(() => reprocess.mutateAsync(doc.id))}>
                      Read this copy again
                    </Button>
                    <input
                      ref={filePicker}
                      type="file"
                      accept={ALLOWED_EXTENSIONS.join(",")}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file || !doc.requirement) return;
                        run(async () => {
                          const created = await betterCopy.mutateAsync({ requirement: doc.requirement!, file });
                          router.push(routes.document(created.id));
                        });
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {officerChecks && !reading && (
              <p className="m-4 rounded-panel border border-line bg-page px-3 py-2.5 text-data text-ink-2">
                Compare the document with what the bank asked for
                {doc.requirement_label ? (
                  <>
                    {" "}
                    (<span className="text-ink">{doc.requirement_label}</span>)
                  </>
                ) : null}
                , then approve it, or reject it with a reason.
              </p>
            )}

            {docFlags.length > 0 && (
              <section
                aria-label="Document checks"
                className="border-b border-line outline-none focus-visible:bg-accent-soft/60"
                tabIndex={-1}
                data-attention={redDocChecks > 0 ? "true" : undefined}
              >
                <h3 className="border-b border-line bg-page px-4 py-1.5 text-xs font-semibold text-ink-2">
                  Document checks
                </h3>
                <div className="space-y-2 px-4 py-2.5">
                  {docFlags.map((f) => (
                    <FlagNote
                      key={f.id}
                      flag={f}
                      editable={editable}
                      onResolve={(note) => run(() => review.resolve.mutateAsync({ flagId: f.id, note }))}
                    />
                  ))}
                </div>
              </section>
            )}

            {doc.fields.length > 0 && (
              <FieldList
                docType={doc.doc_type}
                fields={doc.fields}
                flags={doc.flags}
                editable={editable}
                edits={edits}
                onResolve={(flagId, note) => run(() => review.resolve.mutateAsync({ flagId, note }))}
              />
            )}

            {doc.page_text && (
              <details className="group border-t border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2.5 text-data">
                  <span>
                    <span className="block font-medium text-ink">Text read from the page</span>
                    <span className="block text-xs text-ink-3">Used to check each value. Shows ID numbers in full.</span>
                  </span>
                  <ChevronRight aria-hidden className="h-4 w-4 text-ink-3 transition-transform group-open:rotate-90" />
                </summary>
                <pre className="max-h-80 overflow-auto border-t border-line bg-page px-4 py-3 font-sans text-xs leading-5 whitespace-pre-wrap text-ink-2">
                  {doc.page_text}
                </pre>
              </details>
            )}
          </div>

          <DecisionBar
            doc={doc}
            label={label}
            applicant={app.applicant_name || "the applicant"}
            editable={editable}
            appLocked={appLocked}
            attention={attention}
            unsaved={edits.unsaved.length}
            edits={edited.map((f) => ({
              label: labelFor(f.name),
              from: shownValue(f.name, f.normalized_value),
              to: shownValue(f.name, f.final_value),
            }))}
            warnings={warnings}
            missing={missing}
            onJump={jumpToNext}
            next={
              nextToReview
                ? { href: routes.document(nextToReview.id), label: `Next: ${labelOf(nextToReview)}` }
                : { href: routes.application(app.id), label: "Back to the application" }
            }
            onApprove={(note) => run(() => review.approve.mutateAsync(note))}
            onReject={(note) => run(() => review.reject.mutateAsync(note))}
            onReopen={() => run(() => review.reopen.mutateAsync())}
          />
        </aside>
      </div>

      <Modal
        open={guard.pending !== null}
        title="Leave without saving?"
        onClose={guard.stay}
        footer={
          <>
            <Button variant="danger-quiet" onClick={guard.leave}>
              Leave and discard
            </Button>
            <Button variant="primary" onClick={guard.stay}>
              Stay on this page
            </Button>
          </>
        }
      >
        <p>
          {edits.unsaved.length === 1 ? "Your edit to " : "Your edits to "}
          <span className="font-medium text-ink">
            {edits.unsaved.map((n) => fieldLabel(doc.doc_type, n)).join(", ")}
          </span>{" "}
          {edits.unsaved.length === 1 ? "is" : "are"} not saved. If you leave now,{" "}
          {edits.unsaved.length === 1 ? "it is" : "they are"} lost.
        </p>
      </Modal>
    </div>
  );
}

function summary(total: number, missing: number, checking: number, calculated: number, edited: number) {
  const parts = [`${total - missing} of ${total} details extracted`];
  if (calculated) parts.push(`${calculated} calculated`);
  if (checking) parts.push(`${checking} need${checking === 1 ? "s" : ""} checking`);
  if (edited) parts.push(`${edited} edited`);
  return `${parts.join(", ")}. * marks a required field. Nothing is approved until you approve the document.`;
}

function ReadingState() {
  return (
    <div className="space-y-3 px-4 py-4" role="status">
      <div className="h-1 overflow-hidden rounded-full bg-sunken">
        <div className="ledger-progress h-full w-1/3 rounded-full bg-accent" />
      </div>
      <p className="text-data text-ink-2">Reading the document. This usually takes 10 to 30 seconds.</p>
      <div aria-hidden className="space-y-2.5 pt-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="grid grid-cols-[2fr_3fr] gap-3">
            <div className="h-4 rounded-ctl bg-sunken" />
            <div className="h-4 rounded-ctl bg-sunken" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div role="status" className="flex flex-col bg-page lg:h-workspace">
      <div className="flex h-12 shrink-0 items-center border-b border-line bg-panel px-4 text-body text-ink-2">
        Loading the document…
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="h-[60vh] bg-canvas lg:h-auto lg:flex-1" />
        <div className="w-full space-y-2.5 bg-panel p-4 lg:w-2/5 lg:max-w-[720px] lg:min-w-[440px]">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-4 rounded-ctl bg-sunken" />
          ))}
        </div>
      </div>
    </div>
  );
}

function Pager({
  doc,
  name,
  label,
  Icon,
}: {
  doc: { id: string } | null;
  name: string | null;
  label: string;
  Icon: LucideIcon;
}) {
  const cls = "grid h-8 w-8 place-items-center rounded-ctl";
  if (!doc)
    return (
      <span aria-hidden className={cn(cls, "text-line-strong")}>
        <Icon className="h-4 w-4" />
      </span>
    );
  return (
    <Link
      href={routes.document(doc.id)}
      title={`${label}: ${name}`}
      aria-label={`${label}: ${name}`}
      className={cn(cls, "text-ink-2 hover:bg-sunken hover:text-ink")}
    >
      <Icon className="h-4 w-4" />
    </Link>
  );
}
