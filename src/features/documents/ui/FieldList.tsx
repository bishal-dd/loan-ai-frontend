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
  isRequired,
  mask,
  MASKED,
  sectionsFor,
  type FieldState,
} from "../fields";
import type { FieldEdits } from "../hooks/useFieldEdits";
import type { DocType, Field, Flag } from "../types/document";

/** Badges for the states that need a look. "Extracted" is the normal case: plain muted text, no badge. */
const STATE: Record<FieldState, { label: string; tone: Tone | null }> = {
  extracted: { label: "Extracted", tone: null },
  edited: { label: "Edited", tone: "accent" },
  calculated: { label: "Calculated", tone: "caution" },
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
  const list = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<string | null>(null);

  // One pinned heading: the section at the top of the scrolled list. The headings themselves scroll normally,
  // so they never pile up on each other.
  useEffect(() => {
    const scroller = list.current?.closest<HTMLElement>("[data-scroll]");
    if (!scroller) return;
    const update = () => {
      const top = scroller.getBoundingClientRect().top;
      let title: string | null = null;
      for (const h of list.current?.querySelectorAll<HTMLElement>("h3[data-section]") ?? []) {
        if (h.getBoundingClientRect().top <= top) title = h.dataset.section ?? null;
      }
      setCurrent(title);
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    return () => scroller.removeEventListener("scroll", update);
  }, []);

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
    <div ref={list} onKeyDown={onKeyDown}>
      <div aria-hidden className="sticky top-0 z-20 h-0">
        {current && (
          <div className="border-b border-line bg-page px-4 py-1.5 text-xs font-semibold text-ink-2">{current}</div>
        )}
      </div>
      {sections.map((s) => (
        <section key={s.title} aria-label={s.title}>
          <h3
            data-section={s.title}
            className="border-b border-line bg-page px-4 py-1.5 text-xs font-semibold text-ink-2"
          >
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
  const resolved = flags.filter((f) => f.resolved);
  const state = fieldState(field, open);
  const hasRed = open.some((f) => f.severity === "error");
  const s = state === "checking" && hasRed ? { ...STATE.checking, tone: "neg" as Tone } : STATE[state];
  const label = fieldLabel(docType, name);
  const required = isRequired(docType, name);
  const editing = edits.editing === name;
  const draft = edits.drafts[name];
  const unsaved = edits.unsaved.includes(name);
  const error = edits.errors[name];
  const saving = edits.saving === name;
  const masked = MASKED.has(name) && !revealed;
  const amount = isAmount(name);
  const value = field.final_value ?? "";
  const show = (v: string | null | undefined) => (v ? (masked ? mask(v) : displayValue(name, v)) : "");
  const shown = show(value);
  const hint = inputHint(name);
  const inputId = `field-${name}`;
  const notes = resolved.map((f) => f.resolution_note).filter(Boolean);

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
      data-attention={hasRed || unsaved ? "true" : undefined}
      tabIndex={selected ? 0 : -1}
      onFocus={(e) => {
        if (e.target === e.currentTarget) onSelect();
      }}
      onClick={onSelect}
      aria-label={`${label}${required ? " (required)" : ""}: ${shown || "missing"}. ${s.label}.${editable && !editing ? " Press Enter to edit." : ""}`}
      className={cn(
        "relative scroll-mt-8 px-4 py-2.5 outline-none focus-visible:bg-accent-soft/60",
        selected && "bg-sunken/70 before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-accent",
      )}
    >
      <div className="grid grid-cols-[8rem_minmax(0,1fr)_auto] items-start gap-x-3 2xl:grid-cols-[10rem_minmax(0,1fr)_auto]">
        {editing ? (
          <label htmlFor={inputId} className="pt-1.5 text-data text-ink-2">
            {label}
            {required && <RequiredMark />}
          </label>
        ) : (
          <span className="pt-0.5 text-data text-ink-2">
            {label}
            {required && <RequiredMark />}
          </span>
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
              className={cn("l-input", amount && "tabular-nums")}
            />
            <p id={`${inputId}-help`} className="text-xs text-ink-3">
              {hint && <>{hint}. </>}Enter saves, Esc cancels.
            </p>
            <div className="flex gap-2">
              <Button variant="primary" onClick={save} loading={saving} className="h-7 px-2.5 text-data">
                {error?.retry ? "Retry" : "Save"}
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
            <div className="flex min-w-0 items-start gap-1">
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
              {unsaved ? (
                <Badge tone="caution">Unsaved edit</Badge>
              ) : s.tone ? (
                <Badge tone={s.tone}>{s.label}</Badge>
              ) : (
                <span className="text-xs text-ink-3">{s.label}</span>
              )}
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
                {error?.retry ? "Retry" : "Save"}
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
                {error.message}.{error.retry ? " Your edit is kept: retry when the connection is back." : ""}
              </span>
            </p>
          )}

          {!editing && field.corrected && (
            <p className="text-xs text-ink-3">
              Original: <span className="text-ink-2">{show(field.normalized_value) || "not found"}</span>.
              {field.corrected_by && <> Edited by {field.corrected_by}.</>}
              {notes.length > 0 && <> Note: {notes.join("; ")}</>}
            </p>
          )}
          {!editing && !field.corrected && field.calculation && (
            <details className="group text-xs text-ink-3">
              <summary className="cursor-pointer list-none">
                Original reading:{" "}
                <span className="text-ink-2">
                  {field.raw_value ? `“${masked ? mask(field.raw_value) : field.raw_value}”` : "none"}
                </span>
                <span className="ml-1.5 text-accent underline-offset-2 group-open:hidden hover:underline">
                  How it was calculated
                </span>
              </summary>
              <p className="mt-0.5">{field.calculation}</p>
            </details>
          )}
          {!editing &&
            !field.corrected &&
            !field.calculation &&
            field.raw_value &&
            differs(field.raw_value, field.final_value) &&
            !masked && (
              <p className="text-xs text-ink-3">
                The model read <span className="text-ink-2">&ldquo;{field.raw_value}&rdquo;</span>
              </p>
            )}

          {open.map((f) => (
            <FlagNote
              key={f.id}
              flag={f}
              fieldLabel={label}
              editable={editable && !editing}
              onEnterValue={() => {
                onSelect();
                edits.start(name);
              }}
              onResolve={(note) => onResolve(f.id, note)}
            />
          ))}
          {/* On an edited field the checks are summed up in the "Original … Edited by … Note" line above. */}
          {!field.corrected &&
            resolved.map((f) => (
              <FlagNote key={f.id} flag={f} fieldLabel={label} editable={false} onResolve={noResolve} />
            ))}
        </div>
      </div>
    </div>
  );
}

const noResolve = async () => false;

function RequiredMark() {
  return (
    <>
      <span aria-hidden className="ml-0.5 text-ink-3" title="Required">
        *
      </span>
      <span className="sr-only"> (required)</span>
    </>
  );
}

/**
 * A backend rule that failed, or one a person has checked.
 *  - Red (error): clearing it needs a written note; until then it blocks approval.
 *  - A missing required value: enter it, or write why it can stay empty.
 *  - Yellow (warning): "Mark as checked" with an optional note; it doesn't block approval.
 */
export function FlagNote({
  flag,
  fieldLabel,
  editable,
  onEnterValue,
  onResolve,
}: {
  flag: Flag;
  /** Rules start their message with the field's code name ("month is missing"): show its label instead. */
  fieldLabel?: string;
  editable: boolean;
  onEnterValue?: () => void;
  onResolve: (note?: string) => Promise<boolean>;
}) {
  const [resolving, setResolving] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const message =
    flag.rule === "calculated"
      ? "Check it against the document" // the badge and the line above already say it was calculated
      : fieldLabel && flag.field_name && flag.message.startsWith(flag.field_name)
        ? fieldLabel + flag.message.slice(flag.field_name.length)
        : flag.message;

  if (flag.resolved) {
    return (
      <p className="text-xs text-ink-3">
        {message}. Checked by {flag.resolved_by}.{flag.resolution_note && <> Note: {flag.resolution_note}</>}
      </p>
    );
  }

  const red = flag.severity === "error";
  const missingValue = flag.rule === "required";
  const Icon = red ? CircleAlert : AlertTriangle;
  const prompt = missingValue
    ? "Why can it stay empty? (required)"
    : red
      ? "How did you check it? (required)"
      : "How did you check it? (optional)";
  const ready = !red || note.trim().length > 0;

  return (
    <div className={cn("text-xs", red ? "text-neg" : "text-caution")}>
      <div className="flex items-start gap-1.5">
        <Icon aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 flex-1 leading-5">
          <span className="sr-only">{red ? "Problem: " : "Check: "}</span>
          {message}
        </span>
        {editable && !resolving && (
          <span className="flex shrink-0 gap-2">
            {missingValue && onEnterValue && (
              <LinkButton
                onClick={(e) => {
                  e.stopPropagation();
                  onEnterValue();
                }}
              >
                Enter the value
              </LinkButton>
            )}
            <LinkButton
              onClick={(e) => {
                e.stopPropagation();
                setResolving(true);
              }}
            >
              {missingValue ? "Leave it empty" : "Mark as checked"}
            </LinkButton>
          </span>
        )}
      </div>
      {resolving && (
        <form
          className="mt-1.5 flex gap-1.5 pl-5"
          onClick={(e) => e.stopPropagation()}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!ready) return;
            setBusy(true);
            if (!(await onResolve(note.trim() || undefined))) setBusy(false);
          }}
        >
          <input
            autoFocus
            aria-label={prompt}
            required={red}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setResolving(false);
            }}
            placeholder={prompt}
            className="l-input h-7 min-w-0 flex-1"
          />
          <Button type="submit" variant="primary" loading={busy} disabled={!ready} className="h-7 px-2.5 text-data">
            {missingValue ? "Leave empty" : "Mark checked"}
          </Button>
          <Button onClick={() => setResolving(false)} disabled={busy} className="h-7 px-2.5 text-data">
            Cancel
          </Button>
        </form>
      )}
    </div>
  );
}

function LinkButton({ onClick, children }: { onClick: (e: React.MouseEvent) => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-ctl px-0.5 font-medium text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-ink"
    >
      {children}
    </button>
  );
}
