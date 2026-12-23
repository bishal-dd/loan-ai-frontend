"use client";

import { Check, CircleAlert, Pencil, X, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "@/src/lib/cn";
import { formatNu } from "@/src/lib/format";
import { AMOUNT_FIELDS, FIELD_LABELS, type Field, type Flag } from "../types/document";

type Verdict = "ok" | "warn" | "bad" | "corrected" | "empty";

const VERDICT: Record<Verdict, { Icon: LucideIcon | null; cls: string; label: string }> = {
  ok: { Icon: Check, cls: "bg-ok-soft text-ok", label: "Checked against the page" },
  warn: { Icon: CircleAlert, cls: "bg-warn-soft text-warn", label: "Worth a look" },
  bad: { Icon: X, cls: "bg-bad text-white", label: "Looks wrong" },
  corrected: { Icon: Pencil, cls: "bg-primary-soft text-primary", label: "Corrected by a reviewer" },
  empty: { Icon: null, cls: "bg-subtle text-text-3", label: "Not found on the document" },
};

export function FieldRow({
  field,
  flags,
  editable,
  onSave,
  onResolve,
}: {
  field: Field;
  flags: Flag[];
  editable: boolean;
  onSave: (value: string | null) => Promise<boolean>;
  onResolve: (flagId: number, note?: string) => Promise<boolean>;
}) {
  // null = not editing: show the server's (normalised) value. A string = what the officer is typing.
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const shown = draft ?? field.final_value ?? "";
  const dirty = draft !== null && draft !== (field.final_value ?? "");

  const open = flags.filter((f) => !f.resolved);
  const verdict: Verdict = open.some((f) => f.severity === "error")
    ? "bad"
    : open.length > 0
      ? "warn"
      : field.corrected
        ? "corrected"
        : field.final_value
          ? "ok"
          : "empty";
  const v = VERDICT[verdict];

  async function save() {
    if (!dirty || draft === null) return;
    setSaving(true);
    const ok = await onSave(draft.trim() ? draft : null);
    // On success show the server's normalised value; on failure keep the draft so the officer can fix it.
    if (ok) setDraft(null);
    setSaving(false);
  }

  const label = FIELD_LABELS[field.name] ?? field.name;
  const amount = AMOUNT_FIELDS.has(field.name) ? formatNu(field.final_value) : null;
  // Only mention the model's raw answer when it really differs, not just in formatting ("1,12,500" vs "112500").
  const modelDiffers = sameText(field.raw_value) !== sameText(field.final_value);
  const inputTone =
    verdict === "bad"
      ? "border-bad-line bg-bad-soft/60"
      : verdict === "warn"
        ? "border-warn-line bg-warn-soft/60"
        : "border-transparent bg-transparent hover:border-border-strong";

  return (
    <div className={cn("flex gap-3 px-4 py-3", verdict === "bad" && "bg-bad-soft/30")}>
      <span
        title={v.label}
        className={cn("mt-6 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold", v.cls)}
      >
        {v.Icon ? <v.Icon className="h-3.5 w-3.5" /> : <span aria-hidden>–</span>}
        <span className="sr-only">{v.label}</span>
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor={`field-${field.name}`} className="text-xs font-medium text-text-3">
            {label}
          </label>
          {field.corrected && <span className="text-xs text-primary">Corrected by {field.corrected_by}</span>}
        </div>
        <div className="flex gap-2">
          <input
            id={`field-${field.name}`}
            value={shown}
            disabled={!editable}
            readOnly={saving} // not disabled: disabling would drop keyboard focus
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") setDraft(null);
            }}
            placeholder={editable ? "Not found. Type the value from the document" : "Not found"}
            className={cn(
              "-mx-2 min-w-0 flex-1 rounded-md border px-2 py-1 text-[15px] font-medium text-text outline-none placeholder:font-normal placeholder:text-text-3 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20 disabled:text-text",
              inputTone,
            )}
          />
          {dirty && editable && (
            <button onClick={save} disabled={saving} className="btn-primary px-3 py-1">
              {saving ? "Saving" : "Save"}
            </button>
          )}
        </div>
        {(amount || modelDiffers) && (
          <p className="text-xs text-text-3">
            {amount && <span className="text-text-2">{amount}</span>}
            {amount && modelDiffers && <span className="mx-1.5 text-border-strong">|</span>}
            {modelDiffers && <>The model read {field.raw_value ? `“${field.raw_value}”` : "nothing"}</>}
          </p>
        )}
        {flags.map((flag) => (
          <FlagItem key={flag.id} flag={flag} editable={editable} onResolve={(note) => onResolve(flag.id, note)} />
        ))}
      </div>
    </div>
  );
}

const sameText = (s: string | null | undefined) =>
  (s ?? "")
    .replace(/\.0+$/, "")
    .replace(/[^0-9a-z]/gi, "")
    .toLowerCase();

export function FlagItem({
  flag,
  editable,
  onResolve,
}: {
  flag: Flag;
  editable: boolean;
  onResolve: (note?: string) => Promise<boolean>;
}) {
  const [resolving, setResolving] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  if (flag.resolved) {
    return (
      <p className="text-xs text-text-3">
        <span className="line-through">{flag.message}</span>
        <span className="ml-1.5">
          Marked fine by {flag.resolved_by}
          {flag.resolution_note && <>: {flag.resolution_note}</>}
        </span>
      </p>
    );
  }

  const isError = flag.severity === "error";
  return (
    <div className={cn(
        "rounded-md border px-2.5 py-2 text-xs",
        isError ? "border-bad-line bg-bad-soft text-bad" : "border-warn-line bg-warn-soft text-warn",
      )}>
      <div className="flex items-start justify-between gap-2">
        <span className="leading-relaxed">{flag.message}</span>
        {editable && !resolving && (
          <button
            onClick={() => setResolving(true)}
            className="shrink-0 rounded border border-current/30 bg-surface/70 px-2 py-0.5 font-medium hover:bg-surface"
          >
            It&apos;s correct
          </button>
        )}
      </div>
      {resolving && (
        <form
          className="mt-2 flex gap-1.5"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            if (!(await onResolve(note.trim() || undefined))) setBusy(false);
          }}
        >
          <input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="How did you check? (optional)"
            className="min-w-0 flex-1 rounded border border-border-strong bg-surface px-2 py-1 text-text"
          />
          <button disabled={busy} className="rounded bg-text px-2.5 font-medium text-white disabled:opacity-50">
            Confirm
          </button>
          <button type="button" onClick={() => setResolving(false)} className="px-1 text-text-2 hover:underline">
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}
