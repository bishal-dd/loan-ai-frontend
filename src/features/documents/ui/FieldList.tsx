"use client";

import { AlertTriangle, CircleAlert, Eye, EyeOff, Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge, Button, IconButton, type Tone } from "@/src/components/ledger";
import { cn } from "@/src/lib/cn";
import {
  differs,
  displayValue,
  fieldLabel,
  fieldState,
  inputHint,
  isAmount,
  mask,
  MASKED,
  sectionsFor,
  type FieldState,
} from "../fields";
import type { FieldEdits } from "../hooks/useFieldEdits";
import type { DocType, Field, Flag } from "../types/document";

const STATE: Record<FieldState, { label: string; tone: Tone }> = {
  extracted: { label: "Extracted", tone: "neutral" },
  edited: { label: "Edited", tone: "accent" },
  checking: { label: "Needs checking", tone: "caution" },
  missing: { label: "Missing", tone: "caution" },
};

/**
 * The extracted fields, grouped by section. Keyboard: Up/Down move between fields, Enter edits,
 * Enter again saves, Esc cancels. Shortcuts never fire while typing in a box.
 */
export function FieldList({
  docType,
  fields,
  flags,
  editable,
  edits,
  onResolve,
}: {
  docType: DocType;
  fields: Field[];
  flags: Flag[];
  editable: boolean;
  edits: FieldEdits;
  onResolve: (flagId: number, note?: string) => Promise<boolean>;
}) {
  const sections = sectionsFor(docType, fields);
  const order = sections.flatMap((s) => s.fields.map((f) => f.name));
  const [selected, setSelected] = useState<string | null>(order[0] ?? null);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const rows = useRef(new Map<string, HTMLDivElement>());

  const focusRow = (name: string) => {
    setSelected(name);
    rows.current.get(name)?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest("input, textarea, select, [contenteditable='true']")) return; // typing: no shortcuts
    const row = t.closest<HTMLElement>("[data-field]");
    const current = row?.dataset.field ?? selected;
    const i = current ? order.indexOf(current) : -1;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = order[e.key === "ArrowDown" ? Math.min(order.length - 1, i + 1) : Math.max(0, i - 1)];
      if (next) focusRow(next);
    } else if (e.key === "Enter" && row && t === row && current && editable) {
      e.preventDefault();
      edits.start(current);
    }
  };

  return (
    <div onKeyDown={onKeyDown}>
      {sections.map((s) => (
        <section key={s.title} aria-label={s.title}>
          <h3 className="sticky top-0 z-10 border-b border-line bg-page px-4 py-1.5 text-xs font-semibold text-ink-2">
            {s.title}
          </h3>
          <div className="divide-y divide-line">
            {s.fields.map((f) => (
              <FieldRow
                key={f.name}
                ref={(el) => {
                  if (el) rows.current.set(f.name, el);
                  else rows.current.delete(f.name);
                }}
                docType={docType}
                field={f}
                flags={flags.filter((x) => x.field_name === f.name)}
                editable={editable}
                edits={edits}
                selected={selected === f.name}
                onSelect={() => setSelected(f.name)}
                onDone={() => focusRow(f.name)}
                revealed={revealed.has(f.name)}
                onReveal={(show) =>
                  setRevealed((r) => {
                    const n = new Set(r);
                    if (show) n.add(f.name);
                    else n.delete(f.name);
                    return n;
                  })
                }
                onResolve={onResolve}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function FieldRow({
  ref,
  docType,
  field,
  flags,
  editable,
  edits,
  selected,
  onSelect,
  onDone,
  revealed,
  onReveal,
  onResolve,
}: {
  ref: (el: HTMLDivElement | null) => void;
  docType: DocType;
  field: Field;
  flags: Flag[];
  editable: boolean;
  edits: FieldEdits;
  selected: boolean;
  onSelect: () => void;
  onDone: () => void;
  revealed: boolean;
  onReveal: (show: boolean) => void;
  onResolve: (flagId: number, note?: string) => Promise<boolean>;
}) {
  const name = field.name;
  const open = flags.filter((f) => !f.resolved);
  const state = fieldState(field, open);
  const s = open.some((f) => f.severity === "error") && state === "checking" ? { ...STATE.checking, tone: "neg" as Tone } : STATE[state];
  const label = fieldLabel(docType, name);
  const editing = edits.editing === name;
  const draft = edits.drafts[name];
  const unsaved = edits.unsaved.includes(name);
  const error = edits.errors[name];
  const saving = edits.saving === name;
  const masked = MASKED.has(name) && !revealed;
  const amount = isAmount(name);
  const value = field.final_value ?? "";
  const shown = value ? (masked ? mask(value) : displayValue(name, value)) : "";
  const hint = inputHint(name);
  const inputId = `field-${name}`;

  const save = async () => {
    if (await edits.commit(name)) onDone();
  };

  // A failed save adds a message under the field: keep the whole field in view.
  useEffect(() => {
    if (error) document.querySelector(`[data-field="${name}"]`)?.scrollIntoView({ block: "nearest" });
  }, [error, name]);

  return (
    <div
      ref={ref}
      data-field={name}
      tabIndex={selected ? 0 : -1}
      onFocus={(e) => {
        if (e.target === e.currentTarget) onSelect();
      }}
      onClick={onSelect}
      aria-label={`${label}: ${shown || "missing"}. ${s.label}.${editable && !editing ? " Press Enter to edit." : ""}`}
      className={cn(
        "relative px-4 py-2.5 outline-none focus-visible:bg-accent-soft/60",
        selected && "bg-sunken/70 before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-accent",
      )}
    >
      <div className="grid grid-cols-[8rem_minmax(0,1fr)_auto] items-start gap-x-3 2xl:grid-cols-[10rem_minmax(0,1fr)_auto]">
        {editing ? (
          <label htmlFor={inputId} className="pt-1.5 text-data text-ink-2">
            {label}
          </label>
        ) : (
          <span className="pt-0.5 text-data text-ink-2">{label}</span>
        )}

        {editing ? (
          <div className="col-span-2 space-y-1.5">
            <input
              id={inputId}
              autoFocus
              onFocus={(e) => e.currentTarget.select()}
              value={draft ?? ""}
              readOnly={saving}
              aria-invalid={error ? true : undefined}
              aria-describedby={`${inputId}-help`}
              onChange={(e) => edits.change(name, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  save();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  edits.discard(name);
                  onDone();
                }
              }}
              placeholder="Type the value from the document"
              className={cn("l-input", amount && "text-right tabular-nums")}
            />
            <p id={`${inputId}-help`} className="text-xs text-ink-3">
              {hint && <>{hint}. </>}Enter saves, Esc cancels.
            </p>
            <div className="flex gap-2">
              <Button variant="primary" onClick={save} loading={saving} className="h-7 px-2.5 text-data">
                Save
              </Button>
              <Button
                onClick={() => {
                  edits.discard(name);
                  onDone();
                }}
                disabled={saving}
                className="h-7 px-2.5 text-data"
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className={cn("flex min-w-0 items-start gap-1", amount && "justify-end")}>
              {unsaved ? (
                <span className={cn("min-w-0 break-words text-data font-medium text-ink", amount && "tabular-nums")}>
                  {displayValue(name, draft) || "(empty)"}
                </span>
              ) : shown ? (
                <span
                  className={cn(
                    "min-w-0 text-data font-medium text-ink [overflow-wrap:anywhere]",
                    (amount || MASKED.has(name)) && "tabular-nums",
                  )}
                >
                  {shown}
                </span>
              ) : (
                <span className="text-data text-ink-3">Not found on the document</span>
              )}
              {MASKED.has(name) && value && !unsaved && (
                <IconButton
                  label={revealed ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onReveal(!revealed);
                  }}
                  className="-my-1.5 h-7 w-7"
                >
                  {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </IconButton>
              )}
            </div>
            <div className="flex w-34 items-center justify-end gap-1">
              {unsaved ? <Badge tone="caution">Unsaved edit</Badge> : <Badge tone={s.tone}>{s.label}</Badge>}
              {editable && !unsaved && (
                <IconButton
                  label={`Edit ${label.toLowerCase()}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect();
                    edits.start(name);
                  }}
                  className="-my-1.5 h-7 w-7"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </IconButton>
              )}
            </div>
          </>
        )}

        {/* Below the value, aligned with it: where it came from, who changed it, what to check. */}
        <div className="col-span-2 col-start-2 mt-1 space-y-1 empty:hidden">
        {!editing && unsaved && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={save} loading={saving} className="h-7 px-2.5 text-data">
              {error ? "Retry save" : "Save"}
            </Button>
            <Button onClick={() => edits.start(name)} disabled={saving} className="h-7 px-2.5 text-data">
              Keep editing
            </Button>
            <Button variant="ghost" onClick={() => edits.discard(name)} disabled={saving} className="h-7 px-2 text-data">
              Discard
            </Button>
          </div>
        )}
        {error && (
          <p role="alert" className="flex items-start gap-1.5 text-xs text-neg">
            <CircleAlert aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Not saved: {error.replaceAll(name, label.toLowerCase())}. Your edit is kept{editing ? "; press Enter to try again." : "."}
            </span>
          </p>
        )}
        {field.corrected && !editing && (
          <p className="text-xs text-ink-3">
            Extracted value:{" "}
            <span className="text-ink-2">
              {field.normalized_value
                ? MASKED.has(name) && masked
                  ? mask(field.normalized_value)
                  : displayValue(name, field.normalized_value)
                : "nothing"}
            </span>
            {field.corrected_by && <>, edited by {field.corrected_by}</>}
          </p>
        )}
        {!field.corrected && !editing && field.raw_value && differs(field.raw_value, field.final_value) && !masked && (
          <p className="text-xs text-ink-3">
            The model read <span className="text-ink-2">&ldquo;{field.raw_value}&rdquo;</span>
          </p>
        )}
        {flags.map((f) => (
          <FlagNote
            key={f.id}
            flag={f}
            fieldLabel={label}
            editable={editable && !editing}
            onResolve={(note) => onResolve(f.id, note)}
          />
        ))}
        </div>
      </div>
    </div>
  );
}

/** A backend rule that failed (or was checked by a person). "Mark as checked" resolves the flag with an optional note. */
export function FlagNote({
  flag,
  fieldLabel,
  editable,
  onResolve,
}: {
  flag: Flag;
  /** Rules start their message with the field's code name ("month is missing"): show its label instead. */
  fieldLabel?: string;
  editable: boolean;
  onResolve: (note?: string) => Promise<boolean>;
}) {
  const [resolving, setResolving] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const message =
    fieldLabel && flag.field_name && flag.message.startsWith(flag.field_name)
      ? fieldLabel + flag.message.slice(flag.field_name.length)
      : flag.message;

  if (flag.resolved) {
    return (
      <p className="text-xs text-ink-3">
        <span className="line-through">{message}</span> Checked by {flag.resolved_by}
        {flag.resolution_note && <>: {flag.resolution_note}</>}
      </p>
    );
  }

  const error = flag.severity === "error";
  const Icon = error ? CircleAlert : AlertTriangle;
  return (
    <div className={cn("text-xs", error ? "text-neg" : "text-caution")}>
      <div className="flex items-start gap-1.5">
        <Icon aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 flex-1 leading-5">
          <span className="sr-only">{error ? "Problem: " : "Check: "}</span>
          {message}
        </span>
        {editable && !resolving && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setResolving(true);
            }}
            className="shrink-0 rounded-ctl px-1 font-medium text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-ink"
          >
            Mark as checked
          </button>
        )}
      </div>
      {resolving && (
        <form
          className="mt-1.5 flex gap-1.5 pl-5"
          onClick={(e) => e.stopPropagation()}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            if (!(await onResolve(note.trim() || undefined))) setBusy(false);
          }}
        >
          <input
            autoFocus
            aria-label="How did you check it? (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setResolving(false);
            }}
            placeholder="How did you check? (optional)"
            className="l-input h-7"
          />
          <Button type="submit" variant="primary" loading={busy} className="h-7 px-2.5 text-data">
            Mark checked
          </Button>
          <Button onClick={() => setResolving(false)} disabled={busy} className="h-7 px-2.5 text-data">
            Cancel
          </Button>
        </form>
      )}
    </div>
  );
}
