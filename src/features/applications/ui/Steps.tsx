import { Check } from "lucide-react";
import { cn } from "@/src/lib/cn";
import type { Application } from "../types/application";

/** The stages of checking a loan file (a real sequence, so numbered). Products that aren't scored skip rating. */
export function Steps({ app }: { app: Application }) {
  const scored = app.product.rating !== "none";
  const active = app.documents.filter((d) => d.status !== "rejected");
  const uploaded = app.checklist.every((c) => !c.required || c.state !== "missing");
  const checked = active.length > 0 && active.every((d) => d.status === "approved");
  const consistent = checked && !app.checks.some((c) => c.severity === "error");
  const approved = app.status === "approved";
  const decided = !!app.rating && checked && consistent;
  const steps: [string, boolean][] = [
    ["Upload documents", uploaded],
    ["Check each document", checked],
    ["Compare documents", consistent || approved],
    ...(scored ? [["Rate repayment", decided || approved] as [string, boolean]] : []),
    ["Approve", approved],
  ];
  const done = steps.map(([, d]) => d);
  const current = done.findIndex((d) => !d);

  return (
    <ol className={cn("grid gap-2", scored ? "sm:grid-cols-5" : "sm:grid-cols-4")}>
      {steps.map(([label], i) => {
        const state = done[i] ? "done" : i === current ? "current" : "later";
        return (
          <li
            key={label}
            aria-current={state === "current" ? "step" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm",
              state === "current" && "border-primary-line bg-primary-soft font-medium text-primary",
              state === "done" && "border-border bg-surface text-text-2",
              state === "later" && "border-border bg-surface text-text-3",
            )}
          >
            <span
              className={cn(
                "grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold",
                state === "done" ? "bg-ok text-white" : state === "current" ? "bg-primary text-white" : "bg-subtle text-text-3",
              )}
            >
              {state === "done" ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : i + 1}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
