"use client";

import { ChevronLeft, ExternalLink, Info } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/src/components/ui";
import { Badge, Button } from "@/src/components/ledger";
import { routes } from "@/src/config/routes";
import { ApiError } from "@/src/lib/api-client";
import { formatDate, nu } from "@/src/lib/format";
import { CATEGORY_LABELS } from "@/src/features/products/types/product";
import { RepaymentPanel } from "@/src/features/repayment/ui/RepaymentPanel";
import { useAction } from "@/src/features/shared/hooks/useAction";
import { useApplication } from "./hooks/useApplication";
import { status } from "./queue/queueRow";
import type { Application } from "./types/application";
import { AuditTrail } from "./ui/AuditTrail";
import { ChecksPanel } from "./ui/ChecksPanel";
import { ApprovedPanel, ApprovePanel, DecidedPanel, ExportButtons } from "./ui/DecisionPanels";
import { DocumentChecklist } from "./ui/DocumentChecklist";
import { goTo, isLocked, workItems, workSummary, type WorkItem } from "./work";

/** Screen 2: one loan application. Polls while documents are being read; every action refreshes it. */
export function ApplicationPage({ id }: { id: string }) {
  const { data: app, error: loadError, isPending, refetch } = useApplication(id);

  if (isPending) return <PageSkeleton />;
  if (!app) {
    const missing = loadError instanceof ApiError && loadError.status === 404;
    return (
      <div className="mx-auto max-w-xl space-y-4 px-4 py-8">
        <BackLink />
        <div role="alert" className="space-y-3 rounded-panel border border-line bg-panel px-4 py-4 text-body">
          <p className="font-medium text-ink">
            {missing ? "This application doesn't exist." : "The application couldn't be loaded."}
          </p>
          <p className="text-ink-2">
            {missing
              ? "It may have been deleted, or the link is wrong."
              : `The review service isn't answering (${loadError?.message ?? "unknown error"}). Check that the backend is running.`}
          </p>
          {!missing && <Button onClick={() => refetch()}>Try again</Button>}
        </div>
      </div>
    );
  }
  return <Detail app={app} />;
}

function Detail({ app }: { app: Application }) {
  const { error, setError, run } = useAction();
  const s = status(app);
  const locked = isLocked(app);
  const items = workItems(app);

  return (
    <div className="space-y-4 px-4 py-4">
      <header className="space-y-3">
        <BackLink />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-heading font-semibold text-ink [overflow-wrap:anywhere]">
                {app.applicant_name || "Unnamed applicant"}
              </h1>
              <Badge tone={s.tone}>{s.label}</Badge>
            </div>
            {/* Every open item, most serious first; the button goes to the first. */}
            <p className="text-data text-ink-2">{items.length ? workSummary(items) : s.detail}</p>
          </div>
          <PrimaryAction app={app} items={items} run={run} />
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-panel border border-line bg-panel px-4 py-2.5 sm:grid-cols-4">
          <Meta label="Reference no.">
            <span className="whitespace-nowrap tabular-nums">{app.reference || "None"}</span>
          </Meta>
          <Meta label="Loan type">
            <a
              href={app.product.bob_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-accent"
              title="Open Bank of Bhutan's page for this loan"
            >
              {app.product.name}
              <ExternalLink aria-hidden className="h-3 w-3 shrink-0" />
              <span className="sr-only">(opens bob.bt in a new tab)</span>
            </a>
            <span className="block text-xs text-ink-3">{CATEGORY_LABELS[app.product.category]}</span>
          </Meta>
          <Meta label={app.product.repayment === "interest_only" ? "Overdraft limit" : "Amount"}>
            {app.loan ? (
              <span className="tabular-nums">{nu(app.loan.amount)}</span>
            ) : (
              <span className="text-ink-3">Not entered</span>
            )}
            {app.loan && (
              <span className="block text-xs text-ink-3">
                {+(app.loan.tenure_months / 12).toFixed(1)} years at {app.loan.annual_rate}%
              </span>
            )}
          </Meta>
          <Meta label="Received">
            <span className="tabular-nums">{formatDate(app.created_at)}</span>
          </Meta>
        </dl>
      </header>

      {error && <Alert message={error} onClose={() => setError(null)} />}

      {/* About 68 / 32. The decision stays in view while the officer scrolls the work on the left; on tablet it
          comes first, after the header. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,68fr)_minmax(0,32fr)]">
        <aside
          aria-label="Decision"
          className="lg:sticky lg:top-16 lg:col-start-2 lg:row-start-1 lg:max-h-[calc(100dvh-5rem)] lg:overflow-y-auto"
        >
          <div id="decision" className="scroll-mt-16">
            {app.status === "approved" ? (
              <ApprovedPanel app={app} />
            ) : app.status === "open" ? (
              <ApprovePanel app={app} run={run} />
            ) : (
              <DecidedPanel app={app} run={run} />
            )}
          </div>
        </aside>

        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
          <DocumentChecklist
            applicationId={app.id}
            checklist={app.checklist}
            docs={app.documents}
            locked={locked}
            run={run}
          />
          <ChecksPanel app={app} />
          {app.product.rating === "none" ? (
            <NotScored name={app.product.name} />
          ) : (
            <RepaymentPanel app={app} run={run} />
          )}
          <AuditTrail applicationId={app.id} />
        </div>
      </div>
    </div>
  );
}

/**
 * The one solid navy button while work remains: it goes to the most serious open item. Once nothing is left,
 * the header has none and "Approve" in the decision panel becomes the navy button.
 */
function PrimaryAction({
  app,
  items,
  run,
}: {
  app: Application;
  items: WorkItem[];
  run: ReturnType<typeof useAction>["run"];
}) {
  const router = useRouter();
  if (app.status === "approved") return <ExportButtons app={app} run={run} />;
  const first = items.find((i) => i.target);
  if (!first) {
    return items.length ? <p className="text-data text-ink-2">Waiting for the documents to be read</p> : null;
  }
  return (
    <Button variant="primary" onClick={() => goTo(first.target!, router.push, routes.document)}>
      {first.action}
    </Button>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className="text-data font-medium text-ink">{children}</dd>
    </div>
  );
}

function BackLink() {
  return (
    <Link href={routes.home} className="inline-flex items-center gap-1 rounded-ctl text-data text-ink-2 hover:text-accent">
      <ChevronLeft aria-hidden className="h-4 w-4" />
      Applications
    </Link>
  );
}

export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading the application" className="space-y-4 px-4 py-4">
      <div className="h-4 w-24 rounded-ctl bg-sunken" />
      <div className="h-6 w-72 rounded-ctl bg-sunken" />
      <div className="h-14 rounded-panel border border-line bg-panel" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-2 rounded-panel border border-line bg-panel p-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-8 rounded-ctl bg-sunken" />
          ))}
        </div>
        <div className="h-64 rounded-panel border border-line bg-panel" />
      </div>
    </div>
  );
}

/** Guarantees, letters of credit and loans against deposits, gold or shares aren't repaid from income. */
function NotScored({ name }: { name: string }) {
  return (
    <section className="card flex gap-3 px-4 py-3 text-data">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" aria-hidden />
      <div>
        <h2 className="font-semibold text-ink">No repayment score for this product</h2>
        <p className="mt-1 text-ink-2">
          {name} is secured by what it is issued against, so there is no income to score. Check the documents; the
          decision is yours.
        </p>
      </div>
    </section>
  );
}
