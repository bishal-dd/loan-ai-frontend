import { Check, Clock, X } from "lucide-react";
import { cn } from "@/src/lib/cn";
import type { Step } from "../progress";

const LOOK = {
  todo: { cls: "text-text", Icon: null },
  wait: { cls: "text-primary", Icon: Clock },
  problem: { cls: "text-bad", Icon: X },
  ready: { cls: "text-ok", Icon: Check },
  done: { cls: "text-text-3", Icon: Check },
};

/** "What should the officer do next" with an icon. */
export function NextStep({ step }: { step: Step }) {
  const look = LOOK[step.tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap font-medium", look.cls)}>
      {look.Icon ? <look.Icon className="h-4 w-4" /> : <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />}
      {step.label}
    </span>
  );
}
