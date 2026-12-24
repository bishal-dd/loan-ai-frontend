"use client";

import { ChevronLeft, ExternalLink, Info } from "lucide-react";
import Link from "next/link";
import { Alert, StatusBadge } from "@/src/components/ui";
import { routes } from "@/src/config/routes";
import { ApiError } from "@/src/lib/api-client";
import { formatTime } from "@/src/lib/format";
import { CATEGORY_LABELS } from "@/src/features/products/types/product";
import { RepaymentPanel } from "@/src/features/repayment/ui/RepaymentPanel";
import { useAction } from "@/src/features/shared/hooks/useAction";
import { useApplication } from "./hooks/useApplication";
import { nextStep } from "./progress";
import { ApplicantSummary } from "./ui/ApplicantSummary";
import { AuditTrail } from "./ui/AuditTrail";
import { ChecksPanel } from "./ui/ChecksPanel";
import { ApprovedPanel, ApprovePanel, ExportButtons } from "./ui/DecisionPanels";
import { DocumentSlots } from "./ui/DocumentSlots";
import { NextStep } from "./ui/NextStep";
import { Steps } from "./ui/Steps";

/** Screen 2: one loan application. Polls while the model is reading; every action refreshes it. */
export function ApplicationPage({ id }: { id: string }) {
  const { data: app, error: loadError, isPending } = useApplication(id);
  const { error, setError, run } = useAction();

  return (
    <div className="space-y-6">
      <Link href={routes.home} className="inline-flex items-center gap-1 text-sm text-text-2 hover:text-primary">
        <ChevronLeft className="h-4 w-4" />
        All applications
      </Link>

      {isPending ? (
        <p className="text-sm text-text-3">Loading the application…</p>
      ) : !app ? (
        <Alert
          message={
            loadError instanceof ApiError && loadError.status === 404
              ? "This application doesn't exist."
              : `Couldn't load the application. ${loadError?.message ?? ""}`
          }
        />
      ) : (
        <>
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold tracking-tight">{app.applicant_name || "Unnamed applicant"}</h1>
                <StatusBadge status={app.status} />
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-2">
                <a
                  href={app.product.bob_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-text hover:text-primary"
                  title="Open Bank of Bhutan's page for this loan"
                >
                  {CATEGORY_LABELS[app.product.category]}: {app.product.name}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  <span className="sr-only">(opens bob.bt in a new tab)</span>
                </a>
                <span>Loan {app.reference || `#${app.id.slice(0, 8)}`}</span>
                <span>Received {formatTime(app.created_at)}</span>
              </p>
            </div>
            {app.status === "approved" ? (
              <ExportButtons app={app} run={run} />
            ) : (
              <div className="rounded-xl border border-border bg-surface px-4 py-2.5 text-sm">
                <p className="text-xs text-text-3">Next step</p>
                <NextStep step={nextStep(app)} />
              </div>
            )}
          </header>

          <Steps app={app} />

          {error && <Alert message={error} onClose={() => setError(null)} />}

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="space-y-6">
              {app.product.rating === "none" ? (
                <NotScored name={app.product.name} />
              ) : (
                (app.loan || (app.status !== "approved" && app.documents.length > 0)) && (
                  <RepaymentPanel app={app} run={run} />
                )
              )}
              <ApplicantSummary docs={app.documents} />
              <DocumentSlots
                applicationId={app.id}
                checklist={app.checklist}
                docs={app.documents}
                locked={app.status === "approved"}
                run={run}
              />
            </div>

            <aside className="space-y-6">
              <ChecksPanel app={app} />
              {app.status === "approved" ? <ApprovedPanel app={app} /> : <ApprovePanel app={app} run={run} />}
              <AuditTrail applicationId={app.id} />
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

/** Guarantees, letters of credit and loans against deposits, gold or shares aren't repaid from income. */
function NotScored({ name }: { name: string }) {
  return (
    <section className="card flex gap-3 px-5 py-4 text-sm">
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
      <div>
        <h2 className="font-semibold">No repayment score for this product</h2>
        <p className="mt-1 text-text-2">
          {name} is secured by what it is issued against, so there is no income to score. Check the documents below;
          the decision is yours.
        </p>
      </div>
    </section>
  );
}
