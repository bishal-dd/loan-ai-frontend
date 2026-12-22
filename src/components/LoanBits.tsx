// Small pieces shared by the list and the application page.
import { DOC_TYPE_LABELS, type DocType, type DocumentSummary } from "@/lib/api";
import { REQUIRED_DOCS, type Step } from "@/lib/progress";
import { CheckIcon, ClockIcon, IdCardIcon, LetterIcon, PayslipIcon, XIcon } from "./Icons";

export const DOC_ICONS: Record<DocType, typeof IdCardIcon> = {
  cid_card: IdCardIcon,
  payslip: PayslipIcon,
  salary_certificate: LetterIcon,
};

export type SlotState = "missing" | "reading" | "todo" | "problem" | "done";

/** How far one required document has got (rejected uploads don't count). */
export function slotState(docs: DocumentSummary[], type: DocType): SlotState {
  const mine = docs.filter((d) => d.doc_type === type && d.status !== "rejected");
  if (mine.length === 0) return "missing";
  if (mine.some((d) => d.status === "queued" || d.status === "processing")) return "reading";
  if (mine.some((d) => d.status === "failed" || (d.status !== "approved" && d.open_flags > 0))) return "problem";
  if (mine.every((d) => d.status === "approved")) return "done";
  return "todo";
}

export const SLOT_WORDS: Record<SlotState, string> = {
  missing: "Not uploaded",
  reading: "Being read",
  todo: "To check",
  problem: "Needs a look",
  done: "Approved",
};

/** The three documents a loan needs, as three small tiles. */
export function DocChecklist({ docs }: { docs: DocumentSummary[] }) {
  return (
    <ul className="flex gap-1.5">
      {REQUIRED_DOCS.map((t) => {
        const state = slotState(docs, t);
        const Icon = DOC_ICONS[t];
        const style = {
          missing: "border-dashed border-border-strong text-text-3",
          reading: "border-primary-line bg-primary-soft text-primary",
          todo: "border-border-strong bg-surface text-text-2",
          problem: "border-warn-line bg-warn-soft text-warn",
          done: "border-ok-line bg-ok-soft text-ok",
        }[state];
        const label = `${DOC_TYPE_LABELS[t]}: ${SLOT_WORDS[state].toLowerCase()}`;
        return (
          <li key={t} title={label} className={`relative grid h-8 w-8 place-items-center rounded-lg border ${style}`}>
            <Icon className="h-4 w-4" />
            <span className="sr-only">{label}</span>
            {state === "done" && (
              <CheckIcon className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full bg-ok p-0.5 text-white" />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** "What should the officer do next" with an icon. */
export function NextStep({ step }: { step: Step }) {
  const look = {
    todo: { cls: "text-text", Icon: null },
    wait: { cls: "text-primary", Icon: ClockIcon },
    problem: { cls: "text-bad", Icon: XIcon },
    ready: { cls: "text-ok", Icon: CheckIcon },
    done: { cls: "text-text-3", Icon: CheckIcon },
  }[step.tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap font-medium ${look.cls}`}>
      {look.Icon ? <look.Icon className="h-4 w-4" /> : <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />}
      {step.label}
    </span>
  );
}
