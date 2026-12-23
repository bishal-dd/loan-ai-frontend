import { Check, FileText, IdCard, ReceiptText, type LucideIcon } from "lucide-react";
import { cn } from "@/src/lib/cn";
import {
  DOC_TYPE_LABELS,
  REQUIRED_DOCS,
  type DocType,
  type DocumentSummary,
} from "@/src/features/documents/types/document";

export const DOC_ICONS: Record<DocType, LucideIcon> = {
  cid_card: IdCard,
  payslip: ReceiptText,
  salary_certificate: FileText,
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

const TILE: Record<SlotState, string> = {
  missing: "border-dashed border-border-strong text-text-3",
  reading: "border-primary-line bg-primary-soft text-primary",
  todo: "border-border-strong bg-surface text-text-2",
  problem: "border-warn-line bg-warn-soft text-warn",
  done: "border-ok-line bg-ok-soft text-ok",
};

/** The three documents a loan needs, as three small tiles. */
export function DocChecklist({ docs }: { docs: DocumentSummary[] }) {
  return (
    <ul className="flex gap-1.5">
      {REQUIRED_DOCS.map((t) => {
        const state = slotState(docs, t);
        const Icon = DOC_ICONS[t];
        const label = `${DOC_TYPE_LABELS[t]}: ${SLOT_WORDS[state].toLowerCase()}`;
        return (
          <li key={t} title={label} className={cn("relative grid h-8 w-8 place-items-center rounded-lg border", TILE[state])}>
            <Icon className="h-4 w-4" />
            <span className="sr-only">{label}</span>
            {state === "done" && (
              <Check className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full bg-ok p-0.5 text-white" strokeWidth={3} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
