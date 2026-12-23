"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { Alert, StatusBadge } from "@/src/components/ui";
import { routes } from "@/src/config/routes";
import { ApiError } from "@/src/lib/api-client";
import { formatTime } from "@/src/lib/format";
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
              <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-text-2">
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
              {(app.loan || (app.status !== "approved" && app.documents.length > 0)) && (
                <RepaymentPanel app={app} run={run} />
              )}
              <ApplicantSummary docs={app.documents} />
              <DocumentSlots applicationId={app.id} docs={app.documents} locked={app.status === "approved"} run={run} />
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
