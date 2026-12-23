import { Check, CircleAlert, X } from "lucide-react";
import { cn } from "@/src/lib/cn";
import { isUsable, type DocType } from "@/src/features/documents/types/document";
import type { Application, Check as CheckResult } from "../types/application";

const CHECKS: { rule: string; label: string; needs: (types: Set<DocType>, n: number) => boolean }[] = [
  { rule: "cid_mismatch", label: "Same CID number on every document", needs: (_, n) => n >= 2 },
  { rule: "name_mismatch", label: "Same name on every document", needs: (_, n) => n >= 2 },
  {
    rule: "employer_mismatch",
    label: "Same employer on payslip and certificate",
    needs: (t) => t.has("payslip") && t.has("salary_certificate"),
  },
  {
    rule: "salary_mismatch",
    label: "Salary matches on payslip and certificate",
    needs: (t) => t.has("payslip") && t.has("salary_certificate"),
  },
  { rule: "missing_document", label: "CID card and payslip both provided", needs: () => true },
];

/** Do the documents agree with each other? */
export function ChecksPanel({ app }: { app: Application }) {
  // Only documents the model has finished reading (and that weren't rejected) take part in the checks.
  const read = app.documents.filter(isUsable);
  const types = new Set(read.map((d) => d.doc_type));
  const problems = app.checks.filter((c) => c.severity === "error").length;

  return (
    <section className="card" aria-labelledby="checks-heading">
      <div className="flex items-start justify-between gap-2 border-b border-border px-5 py-4">
        <div>
          <h2 id="checks-heading" className="font-semibold">
            Do the documents agree?
          </h2>
          <p className="text-sm text-text-2">Each document is compared with the others.</p>
        </div>
        {problems > 0 && (
          <span className="shrink-0 rounded-full bg-bad-soft px-2 py-0.5 text-xs font-medium text-bad">
            {problems} mismatch{problems > 1 ? "es" : ""}
          </span>
        )}
      </div>
      <ul className="space-y-3 px-5 py-4">
        {CHECKS.map((c) => {
          const found = app.checks.filter((x) => x.rule === c.rule);
          const ran = c.needs(types, read.length);
          return <CheckRow key={c.rule} label={c.label} found={found} ran={ran || found.length > 0} />;
        })}
      </ul>
    </section>
  );
}

const MARK = {
  ok: { Icon: Check, cls: "bg-ok text-white" },
  warn: { Icon: CircleAlert, cls: "bg-warn text-white" },
  bad: { Icon: X, cls: "bg-bad text-white" },
  idle: { Icon: null, cls: "border border-dashed border-border-strong" },
};

function CheckRow({ label, found, ran }: { label: string; found: CheckResult[]; ran: boolean }) {
  const worst = found.some((c) => c.severity === "error") ? "bad" : found.length ? "warn" : ran ? "ok" : "idle";
  const mark = MARK[worst];
  return (
    <li className="flex gap-3">
      <span aria-hidden className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full", mark.cls)}>
        {mark.Icon && <mark.Icon className="h-3 w-3" strokeWidth={3} />}
      </span>
      <div className="min-w-0 text-sm">
        <p className={worst === "idle" ? "text-text-3" : "text-text"}>
          {label}
          {worst === "idle" && <span className="text-xs"> (waiting for documents)</span>}
        </p>
        {found.map((c, i) => (
          <p key={i} className={cn("mt-0.5 text-xs", c.severity === "error" ? "text-bad" : "text-warn")}>
            {c.message}
          </p>
        ))}
      </div>
    </li>
  );
}
