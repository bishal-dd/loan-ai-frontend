"use client";

import { useEffect, useRef, useState } from "react";
import { AlertIcon, CheckIcon, XIcon } from "@/components/Icons";
import { formatNu, setLoan, summariseRating, type Application, type Eligibility, type Rating } from "@/lib/api";

type Act = (fn: () => Promise<unknown>) => Promise<boolean>;

export const RISK = {
  low: { label: "Low risk", pill: "bg-ok-soft text-ok ring-ok-line", bar: "bg-ok" },
  medium: { label: "Medium risk", pill: "bg-warn-soft text-warn ring-warn-line", bar: "bg-warn" },
  high: { label: "High risk", pill: "bg-bad-soft text-bad ring-bad-line", bar: "bg-bad" },
} as const;

const nu = (n: number | null | undefined) => (n == null ? "–" : (formatNu(String(Math.round(n))) ?? "–"));
/** "25,00,000" / "Nu. 2500000" → 2500000 */
const num = (s: string) => Number(s.replace(/[^0-9.]/g, ""));

/**
 * Repayment ability: the officer enters what the applicant asks for; the bank's formula scores whether they can
 * repay it (0-100, Low / Medium / High risk) from the verified documents, and DeepSeek explains the score in words.
 */
export function EligibilityPanel({ app, act }: { app: Application; act: Act }) {
  const locked = app.status === "approved";
  const [editing, setEditing] = useState(!app.loan);
  const e = app.eligibility;
  const r = app.rating;

  // Ask DeepSeek for a summary whenever there is none for the current data (new loan, corrected value...).
  // A failure is saved by the backend, so this doesn't retry in a loop; the officer can press "Try again".
  const asked = useRef<string | null>(null);
  const want = r?.ai_enabled && r.summary_stale ? `${app.id}:${r.score}:${JSON.stringify(app.loan)}:${app.documents.map((d) => d.status).join()}` : null;
  useEffect(() => {
    if (!want || asked.current === want) return;
    asked.current = want;
    act(() => summariseRating(app.id));
  }, [want, act, app.id]);

  return (
    <section className="card" aria-labelledby="elig-heading">
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 id="elig-heading" className="font-semibold">
            Repayment ability
          </h2>
          <p className="text-sm text-text-2">Can the applicant repay this loan? Scored from the verified documents.</p>
        </div>
        {app.loan && !editing && !locked && (
          <button onClick={() => setEditing(true)} className="btn-quiet px-3 py-1.5">
            Change loan details
          </button>
        )}
      </div>

      {editing && !locked ? (
        <LoanForm app={app} act={act} onDone={() => setEditing(false)} onCancel={app.loan ? () => setEditing(false) : undefined} />
      ) : (
        e && r && app.loan && <Result e={e} r={r} loan={app.loan} onRetry={() => act(() => summariseRating(app.id))} />
      )}
    </section>
  );
}

function LoanForm({
  app,
  act,
  onDone,
  onCancel,
}: {
  app: Application;
  act: Act;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const l = app.loan;
  const [amount, setAmount] = useState(l ? String(l.amount) : "");
  const [years, setYears] = useState(l ? String(l.tenure_months / 12) : "");
  const [rate, setRate] = useState(l ? String(l.annual_rate) : "");
  const [existing, setExisting] = useState(l?.existing_emi ? String(l.existing_emi) : "");
  const [busy, setBusy] = useState(false);
  const valid = num(amount) > 0 && num(years) > 0 && rate.trim() !== "" && num(rate) >= 0;

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!valid) return;
    setBusy(true);
    const ok = await act(() =>
      setLoan(app.id, {
        amount: Math.round(num(amount)),
        tenure_months: Math.round(num(years) * 12),
        annual_rate: num(rate),
        existing_emi: Math.round(num(existing) || 0),
      }),
    );
    setBusy(false);
    if (ok) onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4 px-5 py-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Loan amount" unit="Nu." value={amount} onChange={setAmount} placeholder="e.g. 25,00,000" hint={num(amount) > 0 ? (formatNu(String(Math.round(num(amount)))) ?? undefined) : undefined} />
        <Input label="Repay over" unit="years" value={years} onChange={setYears} placeholder="e.g. 15" />
        <Input label="Interest rate" unit="% a year" value={rate} onChange={setRate} placeholder="e.g. 9" />
        <Input
          label="Existing loan repayments"
          unit="Nu./month"
          value={existing}
          onChange={setExisting}
          placeholder="0 if none"
          hint="EMIs the applicant already pays on other loans"
        />
      </div>
      <div className="flex justify-end gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-quiet">
            Cancel
          </button>
        )}
        <button disabled={!valid || busy} className="btn-primary">
          {busy ? "Rating…" : valid ? "Rate repayment ability" : "Fill in amount, years and rate"}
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
}: {
  e: Eligibility;
  r: Rating;
  loan: NonNullable<Application["loan"]>;
  onRetry: () => void;
}) {
  const risk = RISK[r.risk];
  const limit = e.policy.max_debt_ratio;
  // "Most they can borrow" is worked out over the loan's years, or fewer if they would retire first.
  const yearsToRetire = e.age == null ? Infinity : Math.max(e.policy.max_age_at_end - e.age, 0);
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
        <span aria-hidden className={`rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset ${risk.pill}`}>
          {risk.label}
        </span>
      </div>
      <Meter score={r.score} bands={r.bands} bar={risk.bar} />

      {r.caps.length > 0 && (
        <div className="flex gap-2 rounded-lg border border-bad-line bg-bad-soft px-3 py-2 text-sm text-bad">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <ul className="space-y-1">
            {r.caps.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      <AiSummary r={r} onRetry={onRetry} />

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
                    className={`h-1.5 rounded-full ${f.points === f.max_points ? "bg-ok" : f.points === 0 ? "bg-bad" : "bg-warn"}`}
                    style={{ width: `${(f.points / f.max_points) * 100}%` }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <dl className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border text-center">
        <Figure label="Monthly EMI" value={nu(e.emi)} />
        <Figure
          label="Of net salary"
          value={e.debt_ratio == null ? "–" : `${Math.round(e.debt_ratio * 100)}%`}
          note={`limit ${Math.round(limit * 100)}%`}
          bad={e.debt_ratio != null && e.debt_ratio > limit}
        />
        <Figure label="Most they can borrow" value={nu(e.max_loan_amount)} note={`over ${maxYears} years`} />
      </dl>

      <details className="group rounded-xl border border-border">
        <summary className="flex list-none items-center justify-between px-3 py-2.5 text-sm">
          <span className="font-medium">Bank lending rules</span>
          <span className={`text-xs ${failed ? "text-bad" : "text-text-3"}`}>
            {passed} passed{failed ? `, ${failed} failed` : ""}
            {e.rules.length - passed - failed ? `, ${e.rules.length - passed - failed} to settle` : ""}
          </span>
        </summary>
        <ul className="space-y-2.5 border-t border-border px-3 py-3">
          {e.rules.map((x) => {
            const m = {
              pass: { Icon: CheckIcon, cls: "bg-ok text-white" },
              fail: { Icon: XIcon, cls: "bg-bad text-white" },
              review: { Icon: AlertIcon, cls: "bg-warn text-white" },
            }[x.status];
            return (
              <li key={x.rule} className="flex gap-3 text-sm">
                <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${m.cls}`}>
                  <m.Icon className="h-3 w-3" />
                </span>
                <div className="min-w-0">
                  <p className="font-medium">
                    {x.label}
                    <span className="sr-only">: {x.status}</span>
                  </p>
                  <p className={`text-xs ${x.status === "fail" ? "text-bad" : x.status === "review" ? "text-warn" : "text-text-2"}`}>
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
      <div className={`h-2 rounded-full ${bar}`} style={{ width: `${score}%` }} />
      {[bands.medium_from, bands.low_from].map((t) => (
        <span key={t} className="absolute -top-0.5 h-3 w-px bg-border-strong" style={{ left: `${t}%` }} />
      ))}
    </div>
  );
}

function AiSummary({ r, onRetry }: { r: Rating; onRetry: () => void }) {
  if (!r.ai_enabled) {
    return <p className="text-xs text-text-3">AI summary is switched off (no DeepSeek key set up).</p>;
  }
  if (r.summary) {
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
        <button onClick={onRetry} className="btn-quiet px-3 py-1.5">
          Try again
        </button>
      </div>
    );
  }
  return (
    <p className="rounded-xl bg-subtle px-4 py-3 text-sm text-text-3" role="status">
      DeepSeek is writing a summary…
    </p>
  );
}

function Figure({ label, value, note, bad }: { label: string; value: string; note?: string; bad?: boolean }) {
  return (
    <div className="px-3 py-3">
      <dt className="text-xs text-text-3">{label}</dt>
      <dd className={`mt-0.5 text-lg font-semibold ${bad ? "text-bad" : ""}`}>{value}</dd>
      {note && <dd className="text-xs text-text-3">{note}</dd>}
    </div>
  );
}
