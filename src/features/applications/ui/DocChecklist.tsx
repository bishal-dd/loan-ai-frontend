import {
  Building2,
  FileCheck2,
  FileText,
  IdCard,
  Landmark,
  MapPinned,
  ReceiptText,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import type { DocType } from "@/src/features/documents/types/document";
import type { ChecklistItem, SlotState } from "../types/application";

export const DOC_ICONS: Record<DocType, LucideIcon> = {
  cid_card: IdCard,
  payslip: ReceiptText,
  salary_certificate: FileText,
  trade_licence: Building2,
  lagthram: MapPinned,
  bank_statement: Landmark,
  other: FileCheck2,
};

export const SLOT_WORDS: Record<SlotState, string> = {
  missing: "Not uploaded",
  reading: "Being read",
  todo: "To check",
  problem: "Needs a look",
  done: "Approved",
};

const SEGMENT: Record<SlotState, string> = {
  missing: "bg-subtle ring-1 ring-inset ring-border-strong",
  reading: "bg-primary/60",
  todo: "bg-text-3/50",
  problem: "bg-warn",
  done: "bg-ok",
};

/** The product's required documents as "4 of 7 uploaded" and a bar with one segment per document. */
export function DocChecklist({ checklist }: { checklist: ChecklistItem[] }) {
  const required = checklist.filter((c) => c.required);
  const uploaded = required.filter((c) => c.state !== "missing").length;
  const approved = required.filter((c) => c.state === "done").length;
  const problems = required.filter((c) => c.state === "problem").length;
  return (
    <div className="w-36">
      <p className="flex items-baseline justify-between gap-2 text-xs">
        <span className="whitespace-nowrap font-medium text-text">
          {uploaded} of {required.length}
          <span className="font-normal text-text-3"> uploaded</span>
        </span>
        {problems > 0 ? (
          <span className="whitespace-nowrap text-warn">{problems} to look at</span>
        ) : approved > 0 ? (
          <span className="whitespace-nowrap text-ok">{approved} approved</span>
        ) : null}
      </p>
      <ul className="mt-1.5 flex gap-0.5" aria-label="Required documents">
        {required.map((c) => (
          <li
            key={c.key}
            title={`${c.label}: ${SLOT_WORDS[c.state].toLowerCase()}`}
            className={cn("h-1.5 flex-1 rounded-full", SEGMENT[c.state])}
          >
            <span className="sr-only">
              {c.label}: {SLOT_WORDS[c.state].toLowerCase()}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
