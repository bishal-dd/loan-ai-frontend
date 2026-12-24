import { Check, CircleAlert, Minus, X } from "lucide-react";
import { cn } from "@/src/lib/cn";
import type { Application, Check as CheckResult } from "../types/application";

/**
 * Do the documents agree with each other? The checks that apply come from the product (backend check_list).
 * One line per check. Until the required documents are in, the whole section is one line: there is nothing to
 * compare yet, and missing documents are listed once, in Documents.
 */
export function ChecksPanel({ app }: { app: Application }) {
  const missing = app.checklist.filter(
    (c) => c.required && c.state === "missing",
  ).length;
  const problems = app.checks.filter((c) => c.severity === "error").length;
  const collapsed = missing > 0 && problems === 0;

  return (
    <section
      id="checks"
      aria-labelledby="checks-heading"
      className="scroll-mt-16 rounded-panel border border-line bg-panel"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 py-3">
        <h2 id="checks-heading" className="text-title font-semibold text-ink">
          Do the documents agree?
        </h2>
        <p
          className={cn(
            "text-data",
            problems ? "font-medium text-neg" : "text-ink-2",
          )}
        >
          {collapsed && app.status === "approved"
            ? `Not run: ${missing === 1 ? "a required document was" : `${missing} required documents were`} not provided`
            : collapsed
              ? `Starts when the ${missing === 1 ? "missing required document is" : `${missing} missing required documents are`} uploaded`
              : problems
                ? `${problems} mismatch${problems > 1 ? "es" : ""}`
                : "Each document is compared with the others"}
        </p>
      </div>
      {!collapsed && (
        <ul className="divide-y divide-line border-t border-line">
          {app.check_list.map((c) => {
            const found = app.checks.filter((x) => c.rules.includes(x.rule));
            return (
              <CheckRow
                key={c.key}
                label={c.label}
                found={found}
                ran={c.applies || found.length > 0}
                countOnly={c.rules.includes("missing_document")}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}

const MARK = {
  ok: { Icon: Check, cls: "text-pos", word: "Agrees" },
  warn: { Icon: CircleAlert, cls: "text-caution", word: "" },
  bad: { Icon: X, cls: "text-neg", word: "" },
  idle: {
    Icon: Minus,
    cls: "text-ink-3",
    word: "Doesn't apply to these documents",
  },
};

function CheckRow({
  label,
  found,
  ran,
  countOnly,
}: {
  label: string;
  found: CheckResult[];
  ran: boolean;
  /** "Every required document": a count, not the names (those are listed once, in Documents). */
  countOnly: boolean;
}) {
  const worst = found.some((c) => c.severity === "error")
    ? "bad"
    : found.length
      ? "warn"
      : ran
        ? "ok"
        : "idle";
  const mark = MARK[worst];
  const result =
    countOnly && found.length > 0
      ? `${found.length} required document${found.length === 1 ? "" : "s"} missing or unreadable`
      : found.length
        ? found.map((c) => c.message).join(". ")
        : mark.word;
  return (
    <li className="grid grid-cols-[1rem_minmax(0,2fr)_minmax(0,3fr)] items-start gap-x-2.5 px-4 py-1.5 text-data">
      <mark.Icon
        aria-hidden
        className={cn("mt-0.5 h-4 w-4", mark.cls)}
        strokeWidth={2.5}
      />
      <span className="text-ink">{label}</span>
      <span
        className={cn(
          worst === "bad"
            ? "text-neg"
            : worst === "warn"
              ? "text-caution"
              : "text-ink-3",
        )}
      >
        <span className="sr-only">
          {worst === "bad" ? "Problem: " : worst === "warn" ? "Check: " : ""}
        </span>
        {result}
      </span>
    </li>
  );
}
