import Link from "next/link";
import { Suspense } from "react";
import { AlertIcon } from "@/components/Icons";
import { DocChecklist, NextStep } from "@/components/LoanBits";
import { listApplications, type Application } from "@/lib/api";
import { nextStep, type Step } from "@/lib/progress";
import { RefreshOnShow } from "@/components/RefreshOnShow";
import { NewApplicationForm } from "./NewApplicationForm";

const TABS = [
  { value: "open", label: "To check" },
  { value: "approved", label: "Approved" },
  { value: "all", label: "All" },
] as const;

export default function ApplicationsPage({ searchParams }: PageProps<"/">) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Loan applications</h1>
          <p className="mt-1 text-sm text-text-2">
            Each application needs a CID card, a payslip and a salary certificate. The model reads them; you confirm and
            sign off.
          </p>
        </div>
        <NewApplicationForm />
      </div>
      <RefreshOnShow />
      {/* Live data: streamed in, never cached. */}
      <Suspense fallback={<p className="text-sm text-text-3">Loading applications…</p>}>
        <Queue searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Queue({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  const tab = TABS.find((t) => t.value === params.status)?.value ?? "open";

  let all: Application[];
  try {
    all = await listApplications();
  } catch (e) {
    return (
      <div role="alert" className="card flex gap-3 border-bad-line bg-bad-soft p-4 text-sm text-bad">
        <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-medium">The review service isn&apos;t answering.</p>
          <p className="mt-1">
            Start it with <code className="rounded bg-surface px-1">docker compose up -d</code> in the backend folder, then
            reload. ({(e as Error).message})
          </p>
        </div>
      </div>
    );
  }

  const open = all.filter((a) => a.status === "open");
  const steps = new Map(all.map((a) => [a.id, nextStep(a)]));
  const needYou = open.filter((a) => steps.get(a.id)!.tone !== "wait").length;
  const mismatches = open.filter((a) => a.checks.some((c) => c.severity === "error")).length;
  const shown = tab === "all" ? all : all.filter((a) => a.status === tab);

  return (
    <div className="space-y-6">
      <dl className="grid gap-3 sm:grid-cols-3">
        <Stat label="Waiting for you" value={needYou} hint="Applications with something to check or approve" />
        <Stat
          label="Mismatches found"
          value={mismatches}
          hint="Documents that disagree with each other"
          tone={mismatches ? "bad" : undefined}
        />
        <Stat label="Approved" value={all.length - open.length} hint="Signed off and ready to export" />
      </dl>

      <div className="card overflow-hidden">
        <nav className="flex gap-1 border-b border-border px-3" aria-label="Filter applications">
          {TABS.map((t) => {
            const active = t.value === tab;
            const count = t.value === "all" ? all.length : all.filter((a) => a.status === t.value).length;
            return (
              <Link
                key={t.value}
                href={`/?status=${t.value}`}
                aria-current={active ? "page" : undefined}
                className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium ${
                  active ? "border-primary text-primary" : "border-transparent text-text-2 hover:text-text"
                }`}
              >
                {t.label}
                <span className={`rounded-full px-1.5 text-xs ${active ? "bg-primary-soft" : "bg-subtle text-text-3"}`}>
                  {count}
                </span>
              </Link>
            );
          })}
        </nav>

        {shown.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-medium">{tab === "approved" ? "Nothing approved yet" : "No applications to check"}</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-text-2">
              Start one with <span className="font-medium text-text">New application</span>, then upload the
              applicant&apos;s three documents.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-text-3">
                  <th className="px-5 py-2.5 font-medium">Applicant</th>
                  <th className="px-5 py-2.5 font-medium">Documents</th>
                  <th className="px-5 py-2.5 font-medium">Next step</th>
                  <th className="px-5 py-2.5 text-right font-medium">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.map((a) => (
                  <Row key={a.id} app={a} step={steps.get(a.id)!} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: number; hint: string; tone?: "bad" }) {
  return (
    <div className="card px-5 py-4">
      <dt className="text-sm text-text-2">{label}</dt>
      <dd className={`mt-1 text-3xl font-semibold tracking-tight ${tone === "bad" ? "text-bad" : "text-text"}`}>{value}</dd>
      <dd className="mt-0.5 text-xs text-text-3">{hint}</dd>
    </div>
  );
}

function Row({ app: a, step }: { app: Application; step: Step }) {
  return (
    <tr className="group relative hover:bg-subtle/70">
      <td className="px-5 py-4">
        {/* The whole row is the link (stretched over the row), so it's one big target. */}
        <Link href={`/applications/${a.id}`} className="after:absolute after:inset-0">
          <span className="block whitespace-nowrap font-medium text-text group-hover:text-primary">
            {a.applicant_name || "Unnamed applicant"}
          </span>
          <span className="block whitespace-nowrap text-xs text-text-3">{a.reference || `#${a.id.slice(0, 8)}`}</span>
        </Link>
      </td>
      <td className="px-5 py-4">
        <DocChecklist docs={a.documents} />
      </td>
      <td className="px-5 py-4">
        <NextStep step={step} />
      </td>
      <td className="whitespace-nowrap px-5 py-4 text-right text-text-2">
        {new Date(a.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
      </td>
    </tr>
  );
}
