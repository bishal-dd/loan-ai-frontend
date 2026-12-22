"use client";

import { useState } from "react";
import { AlertIcon, CheckIcon, XIcon } from "@/components/Icons";
import { formatNu, setLoan, type Application, type Eligibility } from "@/lib/api";

type Act = (fn: () => Promise<unknown>) => Promise<boolean>;

const VERDICT = {
  eligible: { title: "Eligible", cls: "border-ok-line bg-ok-soft text-ok", Icon: CheckIcon },
  not_eligible: { title: "Not eligible", cls: "border-bad-line bg-bad-soft text-bad", Icon: XIcon },
  needs_review: { title: "Needs your review", cls: "border-warn-line bg-warn-soft text-warn", Icon: AlertIcon },
} as const;

const nu = (n: number | null | undefined) => (n == null ? "–" : (formatNu(String(Math.round(n))) ?? "–"));
/** "25,00,000" / "Nu. 2500000" → 2500000 */
const num = (s: string) => Number(s.replace(/[^0-9.]/g, ""));

/** Loan eligibility: the officer enters what the applicant asks for; bank rules run on the verified documents. */
export function EligibilityPanel({ app, act }: { app: Application; act: Act }) {
  const locked = app.status === "approved";
  const [editing, setEditing] = useState(!app.loan);
  const e = app.eligibility;

  return (
    <section className="card" aria-labelledby="elig-heading">
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 id="elig-heading" className="font-semibold">
            Loan eligibility
          </h2>
          <p className="text-sm text-text-2">The bank&apos;s lending rules, applied to the verified documents.</p>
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
        e && app.loan && <Result e={e} loan={app.loan} />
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
        <Input label="Loan amount" unit="Nu." value={amount} onChange={setAmount} placeholder="25,00,000" hint={formatNu(String(Math.round(num(amount)))) ?? undefined} />
        <Input label="Repay over" unit="years" value={years} onChange={setYears} placeholder="15" />
        <Input label="Interest rate" unit="% a year" value={rate} onChange={setRate} placeholder="9" />
        <Input
          label="Existing loan repayments"
          unit="Nu./month"
          value={existing}
          onChange={setExisting}
          placeholder="0"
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
          {busy ? "Checking…" : "Check eligibility"}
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
          className="w-full min-w-0 rounded-lg bg-transparent px-3 py-2 text-sm placeholder:text-text-3 focus:outline-none"
        />
        <span className="shrink-0 pr-3 text-xs text-text-3">{unit}</span>
      </span>
      {hint && <span className="block text-xs text-text-3">{hint}</span>}
    </label>
  );
}

function Result({ e, loan }: { e: Eligibility; loan: NonNullable<Application["loan"]> }) {
  const v = VERDICT[e.verdict];
  const firstFail = e.rules.find((r) => r.status === "fail");
  const reviews = e.rules.filter((r) => r.status === "review").length;
  const limit = e.policy.max_debt_ratio;
  const summary =
    e.verdict === "eligible"
      ? `${nu(loan.amount)} over ${loan.tenure_months / 12} years passes every lending rule.`
      : e.verdict === "not_eligible"
        ? firstFail?.message
        : `${reviews} thing${reviews > 1 ? "s" : ""} to settle before a final answer.`;

  return (
    <div className="space-y-4 px-5 py-4">
      <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${v.cls}`}>
        <v.Icon className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="text-lg font-semibold">{v.title}</p>
          <p className="text-sm text-text-2">{summary}</p>
        </div>
      </div>

      <dl className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border text-center">
        <Figure label="Monthly EMI" value={nu(e.emi)} />
        <Figure
          label="Of net salary"
          value={e.debt_ratio == null ? "–" : `${Math.round(e.debt_ratio * 100)}%`}
          note={`limit ${Math.round(limit * 100)}%`}
          bad={e.debt_ratio != null && e.debt_ratio > limit}
        />
        <Figure label="Most they can borrow" value={nu(e.max_loan_amount)} note={`over ${loan.tenure_months / 12} years`} />
      </dl>

      <ul className="space-y-2.5">
        {e.rules.map((r) => {
          const m = {
            pass: { Icon: CheckIcon, cls: "bg-ok text-white" },
            fail: { Icon: XIcon, cls: "bg-bad text-white" },
            review: { Icon: AlertIcon, cls: "bg-warn text-white" },
          }[r.status];
          return (
            <li key={r.rule} className="flex gap-3 text-sm">
              <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${m.cls}`}>
                <m.Icon className="h-3 w-3" />
              </span>
              <div className="min-w-0">
                <p className="font-medium">
                  {r.label}
                  <span className="sr-only">: {r.status}</span>
                </p>
                <p className={`text-xs ${r.status === "fail" ? "text-bad" : r.status === "review" ? "text-warn" : "text-text-2"}`}>
                  {r.message}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-text-3">
        Example limits for the demo; each bank sets its own. The officer makes the final decision.
      </p>
    </div>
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
