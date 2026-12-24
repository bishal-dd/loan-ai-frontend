import { Check, CircleAlert, X } from "lucide-react";
import { cn } from "@/src/lib/cn";
import type { Application, Check as CheckResult } from "../types/application";

/** Do the documents agree with each other? The checks that apply come from the product (backend check_list). */
export function ChecksPanel({ app }: { app: Application }) {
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
        {app.check_list.map((c) => {
          const found = app.checks.filter((x) => c.rules.includes(x.rule));
          return <CheckRow key={c.key} label={c.label} found={found} ran={c.applies || found.length > 0} />;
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
