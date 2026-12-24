"use client";

import { Check, CircleAlert, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/src/lib/cn";
import { nu, parseAmount as num } from "@/src/lib/format";
import type { Application, Eligibility, Loan, Rating } from "@/src/features/applications/types/application";
import type { Run } from "@/src/features/shared/hooks/useAction";
import { useSetLoan } from "../hooks/useSetLoan";
import { useSummariseRating } from "../hooks/useSummariseRating";
import { RISK } from "../risk";

/**
 * Repayment ability: the officer enters what the applicant asks for; the bank's formula scores whether they can
 * repay it (0-100, Low / Medium / High risk) from the verified documents, and DeepSeek explains the score in words.
 */
export function RepaymentPanel({ app, run }: { app: Application; run: Run }) {
  const locked = app.status === "approved";
  const [editing, setEditing] = useState(!app.loan);
  const e = app.eligibility;
  const r = app.rating;
  const summarise = useSummariseRating(app.id);
  const { mutateAsync: writeSummary } = summarise;
  // The DeepSeek summary sends applicant details outside the bank, so it is never asked for on a page view:
  // only when the officer clicks the button (and only if the backend allows it at all).

  return (
    <section className="card" aria-labelledby="elig-heading">
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 id="elig-heading" className="font-semibold">
            Repayment ability
          </h2>
          <p className="text-sm text-text-2">
            {app.product.rating === "business"
              ? "Can the business repay this loan? Scored from its income and the verified documents."
              : "Can the applicant repay this loan? Scored from the verified documents."}
          </p>
        </div>
        {app.loan && !editing && !locked && (
          <button onClick={() => setEditing(true)} className="btn-quiet px-3 py-1.5">
            Change loan details
          </button>
        )}
      </div>

      {editing && !locked ? (
        <LoanForm app={app} run={run} onDone={() => setEditing(false)} onCancel={app.loan ? () => setEditing(false) : undefined} />
      ) : (
        e && r && app.loan && <Result e={e} r={r} loan={app.loan} onRetry={() => run(() => writeSummary())} retrying={summarise.isPending} />
      )}
    </section>
  );
}

function LoanForm({
  app,
  run,
  onDone,
  onCancel,
}: {
  app: Application;
  run: Run;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const l = app.loan;
  const [amount, setAmount] = useState(l ? String(l.amount) : "");
  const [years, setYears] = useState(l ? String(l.tenure_months / 12) : "");
  const [rate, setRate] = useState(l ? String(l.annual_rate) : "");
  const [existing, setExisting] = useState(l?.existing_emi ? String(l.existing_emi) : "");
  const [income, setIncome] = useState(l?.monthly_income ? String(l.monthly_income) : "");
  const business = app.product.rating === "business";
  const overdraft = app.product.repayment === "interest_only";
  const save = useSetLoan(app.id);
  const busy = save.isPending;
  const valid =
    num(amount) > 0 && num(years) > 0 && rate.trim() !== "" && num(rate) >= 0 && (!business || num(income) > 0);

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!valid) return;
    const ok = await run(() =>
      save.mutateAsync({
        amount: Math.round(num(amount)),
        tenure_months: Math.round(num(years) * 12),
        annual_rate: num(rate),
        existing_emi: Math.round(num(existing) || 0),
        monthly_income: business ? Math.round(num(income)) : null,
      }),
    );
    if (ok) onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4 px-5 py-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label={overdraft ? "Overdraft limit" : "Loan amount"}
          unit="Nu."
          value={amount}
          onChange={setAmount}
          placeholder="e.g. 25,00,000"
          hint={num(amount) > 0 ? nu(num(amount)) : undefined}
        />
        <Input
          label={overdraft ? "Limit valid for" : "Repay over"}
          unit="years"
          value={years}
          onChange={setYears}
          placeholder={overdraft ? "e.g. 1" : "e.g. 15"}
          hint={overdraft ? "An overdraft pays the month's interest; the amount drawn is repaid from sales" : undefined}
        />
        <Input label="Interest rate" unit="% a year" value={rate} onChange={setRate} placeholder="e.g. 9" />
        <Input
          label="Existing loan repayments"
          unit="Nu./month"
          value={existing}
          onChange={setExisting}
          placeholder="0 if none"
          hint="EMIs the applicant already pays on other loans"
        />
        {business && (
          <div className="sm:col-span-2">
            <Input
              label="Monthly net income of the business"
              unit="Nu./month"
              value={income}
              onChange={setIncome}
              placeholder="e.g. 1,50,000"
              hint={
                num(income) > 0
                  ? `${nu(num(income))} a month. Profit after costs, from the financial statements`
                  : "Profit after costs, from the financial statements. The bank statement is used to back it up"
              }
            />
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-quiet">
            Cancel
          </button>
        )}
        <button disabled={!valid || busy} className="btn-primary">
          {busy
            ? "Rating…"
            : valid
              ? "Rate repayment ability"
              : business
                ? "Fill in amount, years, rate and income"
                : "Fill in amount, years and rate"}
        </button>
      </div>
    </form>
  );
}

function Input({
  label,
  unit,
  value,
  onChange,
  placeholder,
  hint,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  hint?: string;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <span className="flex items-center rounded-lg border border-border-strong bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full min-w-0 rounded-lg bg-transparent px-3 py-2 text-sm placeholder:text-text-3/60 placeholder:italic focus:outline-none"
        />
        <span className="shrink-0 pr-3 text-xs text-text-3">{unit}</span>
      </span>
      {hint && <span className="block text-xs text-text-3">{hint}</span>}
    </label>
  );
}

function Result({
  e,
  r,
  loan,
  onRetry,
  retrying,
}: {
  e: Eligibility;
  r: Rating;
  loan: Loan;
  onRetry: () => void;
  retrying: boolean;
}) {
  const risk = RISK[r.risk];
  const business = e.income_source === "business";
  const overdraft = e.interest_only;
  const outOf = r.factors.reduce((sum, f) => sum + f.max_points, 0);
  const limit = business ? e.policy.business_max_debt_ratio : e.policy.max_debt_ratio;
  // "Most they can borrow" is worked out over the loan's years, or fewer if they would retire first
  // (salaried applicants only: a business doesn't retire).
  const yearsToRetire = business || e.age == null ? Infinity : Math.max(e.policy.max_age_at_end - e.age, 0);
  const maxYears = Math.min(loan.tenure_months / 12, yearsToRetire);
  const failed = e.rules.filter((x) => x.status === "fail").length;
  const passed = e.rules.filter((x) => x.status === "pass").length;

  return (
    <div className="space-y-5 px-5 py-4">
      {/* Score */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="flex items-baseline gap-1">
          <span className="text-4xl font-semibold tracking-tight">{r.score}</span>
          <span className="text-text-3">/ 100</span>
          <span className="sr-only">, {risk.label}</span>
        </p>
        <span aria-hidden className={cn("rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset", risk.pill)}>
          {risk.label}
        </span>
      </div>
      <Meter score={r.score} bands={r.bands} bar={risk.bar} />

      {r.caps.length > 0 && (
        <div className="flex gap-2 rounded-lg border border-bad-line bg-bad-soft px-3 py-2 text-sm text-bad">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <ul className="space-y-1">
            {r.caps.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      <AiSummary r={r} onRetry={onRetry} retrying={retrying} />

      {/* How the score was worked out */}
      <div>
        <h3 className="mb-2 text-sm font-medium">How the score is made up</h3>
        <ul className="divide-y divide-border rounded-xl border border-border">
          {r.factors.map((f) => (
            <li key={f.key} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{f.label}</p>
                <p className="text-xs text-text-2">{f.message}</p>
              </div>
              <div className="w-24 shrink-0">
                <p className="text-right text-sm font-medium">
                  {f.points}
                  <span className="text-text-3"> / {f.max_points}</span>
                </p>
                <div className="mt-1 h-1.5 rounded-full bg-subtle" aria-hidden>
                  <div
                    className={cn("h-1.5 rounded-full", f.points === f.max_points ? "bg-ok" : f.points === 0 ? "bg-bad" : "bg-warn")}
                    style={{ width: `${(f.points / f.max_points) * 100}%` }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
        {outOf !== 100 && (
          <p className="mt-2 text-xs text-text-3">
            {outOf} points in all, scaled to 100: this product asks for no bank statement, so income evidence is left
            out.
          </p>
        )}
      </div>

      <dl className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border text-center">
        <Figure
          label={overdraft ? "Monthly interest" : "Monthly EMI"}
          value={nu(e.emi)}
          note={overdraft ? "on the full limit" : undefined}
        />
        <Figure
          label={business ? "Of monthly income" : "Of net salary"}
          value={e.debt_ratio == null ? "–" : `${Math.round(e.debt_ratio * 100)}%`}
          note={`limit ${Math.round(limit * 100)}%`}
          bad={e.debt_ratio != null && e.debt_ratio > limit}
        />
        <Figure
          label={overdraft ? "Largest limit" : "Most they can borrow"}
          value={nu(e.max_loan_amount)}
          note={overdraft ? "interest within the limit" : `over ${maxYears} years`}
        />
      </dl>

      <details className="group rounded-xl border border-border">
        <summary className="flex list-none items-center justify-between px-3 py-2.5 text-sm">
          <span className="font-medium">Bank lending rules</span>
          <span className={cn("text-xs", failed ? "text-bad" : "text-text-3")}>
            {passed} passed{failed ? `, ${failed} failed` : ""}
            {e.rules.length - passed - failed ? `, ${e.rules.length - passed - failed} to settle` : ""}
          </span>
        </summary>
        <ul className="space-y-2.5 border-t border-border px-3 py-3">
          {e.rules.map((x) => {
            const m = {
              pass: { Icon: Check, cls: "bg-ok text-white" },
              fail: { Icon: X, cls: "bg-bad text-white" },
              review: { Icon: CircleAlert, cls: "bg-warn text-white" },
            }[x.status];
            return (
              <li key={x.rule} className="flex gap-3 text-sm">
                <span aria-hidden className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full", m.cls)}>
                  <m.Icon className="h-3 w-3" strokeWidth={3} />
                </span>
                <div className="min-w-0">
                  <p className="font-medium">
                    {x.label}
                    <span className="sr-only">: {x.status}</span>
                  </p>
                  <p className={cn("text-xs", x.status === "fail" ? "text-bad" : x.status === "review" ? "text-warn" : "text-text-2")}>
                    {x.message}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </details>

      <p className="text-xs text-text-3">
        Example scoring for the demo; each bank sets its own. The score is advice: the officer makes the final decision.
      </p>
    </div>
  );
}

/** Score bar with the Medium and Low thresholds marked. */
function Meter({ score, bands, bar }: { score: number; bands: Rating["bands"]; bar: string }) {
  return (
    <div aria-hidden className="relative h-2 rounded-full bg-subtle">
      <div className={cn("h-2 rounded-full", bar)} style={{ width: `${score}%` }} />
      {[bands.medium_from, bands.low_from].map((t) => (
        <span key={t} className="absolute -top-0.5 h-3 w-px bg-border-strong" style={{ left: `${t}%` }} />
      ))}
    </div>
  );
}

function AiSummary({ r, onRetry, retrying }: { r: Rating; onRetry: () => void; retrying: boolean }) {
  if (!r.ai_enabled) {
    return (
      <p className="text-xs text-text-3">
        AI summary is off. It would send the applicant&apos;s details to DeepSeek, outside the bank.
      </p>
    );
  }
  if (r.summary && !r.summary_stale) {
    return (
      <figure className="rounded-xl bg-subtle px-4 py-3">
        <blockquote className="text-sm leading-relaxed text-text">{r.summary}</blockquote>
        <figcaption className="mt-1.5 text-xs text-text-3">
          Written by DeepSeek (cloud) from the figures below. It explains the score; it doesn&apos;t set it.
        </figcaption>
      </figure>
    );
  }
  if (r.summary_error) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-4 py-3 text-sm">
        <p className="text-text-2">No AI summary: {r.summary_error}.</p>
        <button onClick={onRetry} disabled={retrying} className="btn-quiet px-3 py-1.5">
          Try again
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-4 py-3 text-sm">
      <p className="text-text-2">
        {retrying
          ? "DeepSeek is writing a summary…"
          : "DeepSeek can explain this score in words. This sends the applicant's details to DeepSeek, outside the bank."}
      </p>
      <button onClick={onRetry} disabled={retrying} className="btn-quiet px-3 py-1.5">
        Explain with DeepSeek
      </button>
    </div>
  );
}

function Figure({ label, value, note, bad }: { label: string; value: string; note?: string; bad?: boolean }) {
  return (
    <div className="px-3 py-3">
      <dt className="text-xs text-text-3">{label}</dt>
      <dd className={cn("mt-0.5 text-lg font-semibold", bad && "text-bad")}>{value}</dd>
      {note && <dd className="text-xs text-text-3">{note}</dd>}
    </div>
  );
}
