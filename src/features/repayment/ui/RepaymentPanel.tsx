"use client";

import { Check, CircleAlert, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/src/lib/cn";
import { nu, parseAmount as num, tidy } from "@/src/lib/format";
import { isProvisional } from "@/src/features/applications/work";
import type { Application, Eligibility, Loan, Rating } from "@/src/features/applications/types/application";
import type { Run } from "@/src/features/shared/hooks/useAction";
import { useSetLoan } from "../hooks/useSetLoan";
import { useSummariseRating } from "../hooks/useSummariseRating";
import { Badge, type Tone } from "@/src/components/ledger";
import { RISK } from "../risk";

const RISK_TONE: Record<Rating["risk"], Tone> = { low: "pos", medium: "caution", high: "neg" };

/**
 * Repayment ability: the officer enters what the applicant asks for; the bank's formula scores whether they can
 * repay it (0-100, Low / Medium / High risk) from the verified documents, and DeepSeek explains the score in words.
 */
export function RepaymentPanel({ app, run }: { app: Application; run: Run }) {
  const locked = app.status === "approved" || app.status === "rejected";
  // The officer opened the form (to enter or change the loan). Kept apart from what the page shows by default,
  // so the form appears as soon as the documents are in, not only if they were in when the page loaded.
  const [opened, setEditing] = useState(false);
  const e = app.eligibility;
  const r = app.rating;
  const summarise = useSummariseRating(app.id);
  const { mutateAsync: writeSummary } = summarise;
  // The DeepSeek summary sends applicant details outside the bank, so it is never asked for on a page view:
  // only when the officer clicks the button (and only if the backend allows it at all).

  // The rating reads the documents the system reads; a missing officer-checked document doesn't hold it back
  const missing = app.checklist.filter((c) => c.required && c.ai_reads && c.state === "missing").length;
  const waiting = missing > 0; // the rating needs the documents: until then, one line (the loan can still be entered)
  // No loan yet and the documents are in: the form is the whole point of this section, so show it.
  const editing = opened || (!app.loan && !waiting);
  const provisional = isProvisional(app);
  const loanLine = app.loan
    ? `${nu(app.loan.amount)} over ${+(app.loan.tenure_months / 12).toFixed(1)} years at ${app.loan.annual_rate}%`
    : null;

  return (
    <section id="repayment" className="scroll-mt-16 rounded-panel border border-line bg-panel" aria-labelledby="elig-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 py-3">
        <h2 id="elig-heading" className="text-title font-semibold text-ink">
          Repayment ability
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-data text-ink-2">
          {waiting && !editing && locked && <span>Not rated: the documents it reads were not provided</span>}
          {waiting && !editing && !locked && (
            <span>
              Starts when {missing === 1 ? "1 more document it reads is" : `${missing} more documents it reads are`}{" "}
              uploaded{loanLine && <>. Loan: <span className="whitespace-nowrap text-ink">{loanLine}</span></>}
            </span>
          )}
          {!waiting && !editing && loanLine && <span className="whitespace-nowrap">{loanLine}</span>}
          {!editing && !locked && (app.loan || waiting) && (
            <button onClick={() => setEditing(true)} className="l-btn-secondary h-7 shrink-0 px-2.5 text-data">
              {app.loan ? "Change loan" : "Enter loan details"}
            </button>
          )}
        </div>
      </div>

      {editing && !locked ? (
        <LoanForm app={app} run={run} onDone={() => setEditing(false)} onCancel={opened && (app.loan || waiting) ? () => setEditing(false) : undefined} />
      ) : (
        !waiting &&
        e &&
        r &&
        app.loan && (
          <Result
            e={e}
            r={r}
            loan={app.loan}
            provisional={provisional}
            onRetry={() => run(() => writeSummary())}
            retrying={summarise.isPending}
          />
        )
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
    <form onSubmit={submit} className="space-y-4 border-t border-line px-4 py-3">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
          <div className="sm:col-span-2 xl:col-span-4">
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
      <div className="flex flex-wrap items-center justify-end gap-3">
        {!valid && (
          <span className="text-xs text-ink-3">
            {business ? "Enter the amount, years, rate and income" : "Enter the amount, years and rate"}
          </span>
        )}
        {onCancel && (
          <button type="button" onClick={onCancel} className="l-btn-secondary">
            Cancel
          </button>
        )}
        <button disabled={!valid || busy} className="l-btn-secondary">
          {busy ? "Calculating…" : "Calculate"}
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
    <label className="block space-y-1">
      <span className="text-data font-medium text-ink">{label}</span>
      <span className="flex h-8 items-center rounded-ctl border border-line-strong bg-panel focus-within:border-accent focus-within:outline-2 focus-within:outline-accent/25">
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent px-2.5 text-data tabular-nums text-ink placeholder:text-ink-3 focus:outline-none"
        />
        <span className="shrink-0 pr-2.5 text-xs whitespace-nowrap text-ink-3">{unit}</span>
      </span>
      {hint && <span className="block text-xs text-ink-3">{hint}</span>}
    </label>
  );
}

function Result({
  e,
  r,
  loan,
  provisional,
  onRetry,
  retrying,
}: {
  e: Eligibility;
  r: Rating;
  loan: Loan;
  /** Some documents it uses aren't approved yet: grey, no risk label, said plainly. */
  provisional: boolean;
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
    <div className="space-y-4 border-t border-line px-4 py-3">
      {/* Score and the three figures, one row */}
      <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-center">
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className={cn("flex items-baseline gap-1", provisional ? "text-ink-2" : "text-ink")}>
              <span className="text-display font-semibold tabular-nums">{r.score}</span>
              <span className="text-ink-3">/ 100</span>
            </p>
            {provisional ? (
              <span className="flex flex-wrap items-baseline gap-x-2 text-data">
                <span className="font-medium text-ink-2">Provisional</span>
                <span className="text-ink-3">Based on documents not yet checked</span>
              </span>
            ) : (
              <Badge tone={RISK_TONE[r.risk]}>{risk.label}</Badge>
            )}
          </div>
          <Meter score={r.score} bands={r.bands} bar={provisional ? "bg-line-strong" : risk.bar} />
        </div>
        <dl className="grid grid-cols-3 divide-x divide-line rounded-panel border border-line text-center">
          <Figure
            label={overdraft ? "Monthly interest" : "Monthly EMI"}
            value={nu(e.emi)}
            note={overdraft ? "on the full limit" : undefined}
          />
          <Figure
            label={business ? "Of monthly income" : "Of net salary"}
            value={e.debt_ratio == null ? "–" : `${Math.round(e.debt_ratio * 100)}%`}
            note={`limit ${Math.round(limit * 100)}%`}
            bad={!provisional && e.debt_ratio != null && e.debt_ratio > limit}
          />
          <Figure
            label={overdraft ? "Largest limit" : "Most they can borrow"}
            value={nu(e.max_loan_amount)}
            note={overdraft ? "interest within the limit" : `over ${maxYears} years`}
          />
        </dl>
      </div>

      {r.caps.length > 0 && (
        <ul
          className={cn(
            "space-y-0.5 rounded-panel border px-3 py-2 text-data",
            provisional ? "border-line bg-page text-ink-2" : "border-neg-line bg-neg-soft text-neg",
          )}
        >
          {r.caps.map((c) => (
            <li key={c}>{tidy(c)}</li>
          ))}
        </ul>
      )}

      <AiSummary r={r} onRetry={onRetry} retrying={retrying} />

      {/* Score breakdown and the bank's lending rules, side by side */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <h3 className="mb-1.5 text-data font-semibold text-ink">How the score is made up</h3>
          <ul className="divide-y divide-line rounded-panel border border-line">
            {r.factors.map((f) => (
              <li key={f.key} className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-3 px-3 py-1.5 text-data">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{f.label}</p>
                  <p className="text-xs text-ink-2">{tidy(f.message)}</p>
                </div>
                <div>
                  <p className="text-right tabular-nums text-ink">
                    {f.points}
                    <span className="text-ink-3"> / {f.max_points}</span>
                  </p>
                  <div className="mt-1 h-1 rounded-full bg-sunken" aria-hidden>
                    <div
                      className={cn(
                        "h-1 rounded-full",
                        provisional
                          ? "bg-line-strong"
                          : f.points === f.max_points
                            ? "bg-pos"
                            : f.points === 0
                              ? "bg-neg"
                              : "bg-caution",
                      )}
                      style={{ width: `${(f.points / f.max_points) * 100}%` }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {outOf !== 100 && (
            <p className="mt-1.5 text-xs text-ink-3">
              {outOf} points in all, scaled to 100: this product asks for no bank statement, so income evidence is
              left out.
            </p>
          )}
        </div>
        <div>
          <h3 className="mb-1.5 flex items-baseline justify-between gap-2 text-data font-semibold text-ink">
            Lending rules
            <span className={cn("text-xs font-normal", failed ? "text-neg" : "text-ink-3")}>
              {passed} passed{failed ? `, ${failed} failed` : ""}
              {e.rules.length - passed - failed ? `, ${e.rules.length - passed - failed} to settle` : ""}
            </span>
          </h3>
          <ul className="divide-y divide-line rounded-panel border border-line">
            {e.rules.map((x) => {
              const m = {
                pass: { Icon: Check, cls: "text-pos", word: "Passed" },
                fail: { Icon: X, cls: "text-neg", word: "Failed" },
                review: { Icon: CircleAlert, cls: "text-caution", word: "To settle" },
              }[x.status];
              return (
                <li key={x.rule} className="grid grid-cols-[1rem_minmax(0,1fr)] gap-2.5 px-3 py-1.5 text-data">
                  <m.Icon aria-hidden className={cn("mt-0.5 h-4 w-4", m.cls)} strokeWidth={2.5} />
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      {x.label}
                      <span className="sr-only">: {m.word}</span>
                    </p>
                    <p className={cn("text-xs", x.status === "fail" ? "text-neg" : x.status === "review" ? "text-caution" : "text-ink-2")}>
                      {tidy(x.message)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <p className="text-xs text-ink-3">
        Example scoring for the demo; each bank sets its own. The score is advice: the officer makes the final decision.
      </p>
    </div>
  );
}

/** Score bar with the Medium and Low thresholds marked. */
function Meter({ score, bands, bar }: { score: number; bands: Rating["bands"]; bar: string }) {
  return (
    <div aria-hidden className="relative h-2 rounded-full bg-sunken">
      <div className={cn("h-2 rounded-full", bar)} style={{ width: `${score}%` }} />
      {[bands.medium_from, bands.low_from].map((t) => (
        <span key={t} className="absolute -top-0.5 h-3 w-px bg-border-strong" style={{ left: `${t}%` }} />
      ))}
    </div>
  );
}

function AiSummary({ r, onRetry, retrying }: { r: Rating; onRetry: () => void; retrying: boolean }) {
  if (!r.ai_enabled) return null; // switched off in the backend: nothing to show
  if (r.summary && !r.summary_stale) {
    return (
      <figure className="rounded-panel border border-line bg-page px-3 py-2">
        <blockquote className="text-data text-ink">{r.summary}</blockquote>
        <figcaption className="mt-1.5 text-xs text-ink-3">
          Written by DeepSeek (cloud) from the figures below. It explains the score; it doesn&apos;t set it.
        </figcaption>
      </figure>
    );
  }
  if (r.summary_error) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-line px-3 py-2 text-data">
        <p className="text-ink-2">No AI summary: {r.summary_error}.</p>
        <button onClick={onRetry} disabled={retrying} className="l-btn-secondary h-7 px-2.5 text-data">
          Try again
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-line px-3 py-2 text-data">
      <p className="text-ink-2">
        {retrying
          ? "DeepSeek is writing a summary…"
          : "DeepSeek can explain this score in words. This sends the applicant's details to DeepSeek, outside the bank."}
      </p>
      <button onClick={onRetry} disabled={retrying} className="l-btn-secondary h-7 px-2.5 text-data">
        Explain with DeepSeek
      </button>
    </div>
  );
}

function Figure({ label, value, note, bad }: { label: string; value: string; note?: string; bad?: boolean }) {
  return (
    <div className="px-2 py-2">
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className={cn("mt-0.5 whitespace-nowrap text-title font-semibold tabular-nums", bad && "text-neg")}>{value}</dd>
      {note && <dd className="text-xs text-ink-3">{note}</dd>}
    </div>
  );
}
