"use client";

import { ChevronRight, CircleAlert, Search } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { routes } from "@/src/config/routes";
import { cn } from "@/src/lib/cn";
import { formatDate, nu, nuShort } from "@/src/lib/format";
import { RISK } from "@/src/features/repayment/risk";
import { useApplications } from "./hooks/useApplications";
import { nextStep, type Step } from "./progress";
import type { Application } from "./types/application";
import { DocChecklist } from "./ui/DocChecklist";
import { NewApplicationDialog } from "./ui/NewApplicationDialog";
import { NextStep } from "./ui/NextStep";

const TABS = [
  { value: "open", label: "To check" },
  { value: "approved", label: "Approved" },
  { value: "all", label: "All" },
] as const;

/** Screen 1: the officer's queue of loan applications. */
export function ApplicationsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Loan applications</h1>
          <p className="mt-1 text-sm text-text-2">
            Pick the loan product, upload its documents. The model reads them; you confirm and sign off.
          </p>
        </div>
        <NewApplicationDialog />
      </div>
      <Queue />
    </div>
  );
}

function Queue() {
  const params = useSearchParams();
  const tab = TABS.find((t) => t.value === params.get("status"))?.value ?? "open";
  const q = (params.get("q") ?? "").trim();
  const { applications: all, isPending, error } = useApplications();

  if (isPending) return <p className="text-sm text-text-3">Loading applications…</p>;
  if (error) {
    return (
      <div role="alert" className="card flex gap-3 border-bad-line bg-bad-soft p-4 text-sm text-bad">
        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-medium">The review service isn&apos;t answering.</p>
          <p className="mt-1">
            Start the backend (<code className="rounded bg-surface px-1">uv run uvicorn app.main:app --port 8080</code>{" "}
            in the backend folder), then reload. ({error.message})
          </p>
        </div>
      </div>
    );
  }

  const open = all.filter((a) => a.status === "open");
  const steps = new Map(all.map((a) => [a.id, nextStep(a)]));
  const flagged = open.filter((a) => a.rating?.risk === "high" || a.checks.some((c) => c.severity === "error")).length;
  const needYou = open.filter((a) => steps.get(a.id)!.tone !== "wait").length;
  const inReview = open.reduce((sum, a) => sum + (a.loan?.amount ?? 0), 0);
  const byTab = tab === "all" ? all : all.filter((a) => a.status === tab);
  const needle = q.toLowerCase();
  const shown = needle
    ? byTab.filter((a) =>
        `${a.applicant_name ?? ""} ${a.reference ?? ""} ${a.product.name}`.toLowerCase().includes(needle),
      )
    : byTab;

  return (
    <div className="space-y-6">
      {/* One summary strip: the numbers a lending desk watches */}
      <dl className="card grid grid-cols-2 divide-border lg:grid-cols-4 lg:divide-x [&>div:nth-child(-n+2)]:border-b [&>div:nth-child(-n+2)]:border-border lg:[&>div:nth-child(-n+2)]:border-b-0">
        <Stat label="In review" value={String(open.length)} hint={`${needYou} waiting for you`} />
        <Stat label="Flagged" value={String(flagged)} hint="High risk or documents that disagree" bad={flagged > 0} />
        <Stat label="Approved" value={String(all.length - open.length)} hint="Signed off, ready to export" />
        <Stat label="Loan value in review" value={inReview ? nuShort(inReview) : "–"} hint="Total requested, open applications" />
      </dl>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-3">
          <nav className="flex gap-1" aria-label="Filter applications">
            {TABS.map((t) => {
              const active = t.value === tab;
              const count = t.value === "all" ? all.length : all.filter((a) => a.status === t.value).length;
              return (
                <Link
                  key={t.value}
                  href={routes.applications(t.value, q)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium",
                    active ? "border-primary text-primary" : "border-transparent text-text-2 hover:text-text",
                  )}
                >
                  {t.label}
                  <span className={cn("rounded-full px-1.5 text-xs", active ? "bg-primary-soft" : "bg-subtle text-text-3")}>
                    {count}
                  </span>
                </Link>
              );
            })}
          </nav>
          {/* Search lives in the URL, so it can be shared and survives a reload */}
          <Form action={routes.home} role="search" className="w-full py-2 sm:w-auto">
            <input type="hidden" name="status" value={tab} />
            <label className="flex w-full items-center gap-2 rounded-lg border border-border-strong bg-surface px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 sm:w-64">
              <Search className="h-4 w-4 shrink-0 text-text-3" />
              <span className="sr-only">Search applications</span>
              <input
                key={q}
                name="q"
                defaultValue={q}
                placeholder="Search name, reference or loan"
                className="w-full min-w-0 bg-transparent py-1.5 text-sm placeholder:text-text-3 focus:outline-none"
              />
            </label>
          </Form>
        </div>

        {shown.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-medium">
              {q ? `No applications match “${q}”` : tab === "approved" ? "Nothing approved yet" : "No applications to check"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-text-2">
              {q ? (
                <Link href={routes.applications(tab)} className="text-primary hover:underline">
                  Clear the search
                </Link>
              ) : (
                <>
                  Start one with <span className="font-medium text-text">New application</span>, pick the loan
                  product, then upload its documents.
                </>
              )}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-subtle/60">
                <tr className="border-b border-border text-left text-xs text-text-3">
                  <th className="px-5 py-2.5 font-medium">Applicant</th>
                  <th className="px-5 py-2.5 font-medium">Loan requested</th>
                  <th className="px-5 py-2.5 font-medium">Documents</th>
                  <th className="px-5 py-2.5 font-medium">Repayment</th>
                  <th className="px-5 py-2.5 font-medium">Next step</th>
                  <th className="px-5 py-2.5 text-right font-medium">Received</th>
                  <th className="w-10" aria-hidden />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.map((a) => (
                  <Row key={a.id} app={a} step={steps.get(a.id)!} />
                ))}
              </tbody>
            </table>
            <p className="border-t border-border px-5 py-2.5 text-xs text-text-3">
              Showing {shown.length} of {all.length} application{all.length === 1 ? "" : "s"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, hint, bad }: { label: string; value: string; hint: string; bad?: boolean }) {
  return (
    <div className="px-5 py-4">
      <dt className="text-xs font-medium text-text-3">{label}</dt>
      <dd className={cn("mt-1 whitespace-nowrap text-xl font-semibold tracking-tight sm:text-2xl", bad ? "text-bad" : "text-text")}>
        {value}
      </dd>
      <dd className="mt-0.5 text-xs text-text-3">{hint}</dd>
    </div>
  );
}

function initials(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function Row({ app: a, step }: { app: Application; step: Step }) {
  const r = a.rating;
  return (
    <tr className="group relative hover:bg-subtle/70">
      <td className="px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary"
          >
            {initials(a.applicant_name)}
          </span>
          {/* The whole row is the link (stretched over the row), so it's one big target. */}
          <Link href={routes.application(a.id)} className="after:absolute after:inset-0">
            <span className="block whitespace-nowrap font-medium text-text group-hover:text-primary">
              {a.applicant_name || "Unnamed applicant"}
            </span>
            <span className="block whitespace-nowrap text-xs text-text-3">
              {a.product.name} · {a.reference || `#${a.id.slice(0, 8)}`}
            </span>
          </Link>
        </div>
      </td>
      <td className="whitespace-nowrap px-5 py-3.5">
        {a.loan ? (
          <>
            <span className="block font-medium">{nu(a.loan.amount)}</span>
            <span className="block text-xs text-text-3">
              {+(a.loan.tenure_months / 12).toFixed(1)} years at {a.loan.annual_rate}%
            </span>
          </>
        ) : (
          <span className="text-text-3">Not entered</span>
        )}
      </td>
      <td className="px-5 py-3.5">
        <DocChecklist checklist={a.checklist} />
      </td>
      <td className="whitespace-nowrap px-5 py-3.5">
        {r ? (
          <span className="flex items-center gap-2.5">
            <span className="w-8 text-right font-semibold tabular-nums">{r.score}</span>
            <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", RISK[r.risk].pill)}>
              {RISK[r.risk].short}
            </span>
          </span>
        ) : a.product.rating === "none" ? (
          <span className="text-xs text-text-3">Not scored</span>
        ) : (
          <span className="text-text-3">–</span>
        )}
      </td>
      <td className="px-5 py-3.5">
        <NextStep step={step} />
      </td>
      <td className="whitespace-nowrap px-5 py-3.5 text-right text-text-2">{formatDate(a.created_at)}</td>
      <td className="pr-4 text-text-3 group-hover:text-primary">
        <ChevronRight className="h-4 w-4" />
      </td>
    </tr>
  );
}
