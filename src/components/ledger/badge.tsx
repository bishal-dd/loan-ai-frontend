import { cn } from "@/src/lib/cn";

export type Tone = "neutral" | "accent" | "pos" | "caution" | "neg";

const TONES: Record<Tone, string> = {
  neutral: "border-line bg-sunken text-ink-2",
  accent: "border-accent-line bg-accent-soft text-accent",
  pos: "border-pos-line bg-pos-soft text-pos",
  caution: "border-caution-line bg-caution-soft text-caution",
  neg: "border-neg-line bg-neg-soft text-neg",
};

/** A status word. Colour is never the only signal: the label always says it. */
export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center whitespace-nowrap rounded-ctl border px-1.5 text-xs font-medium",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A key on the keyboard, for shortcut hints. */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-ctl border border-line-strong bg-panel px-1 font-sans text-[11px] font-medium text-ink-2">
      {children}
    </kbd>
  );
}
