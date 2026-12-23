import { cn } from "@/src/lib/cn";

type Status = "queued" | "processing" | "needs_review" | "ready" | "approved" | "rejected" | "failed" | "open";
type Tone = "neutral" | "info" | "warn" | "ok" | "okSolid" | "bad" | "muted";

export const STATUS: Record<Status, { label: string; tone: Tone }> = {
  queued: { label: "Waiting", tone: "neutral" },
  processing: { label: "Reading", tone: "info" },
  needs_review: { label: "Needs check", tone: "warn" },
  ready: { label: "Looks good", tone: "ok" },
  approved: { label: "Approved", tone: "okSolid" },
  rejected: { label: "Rejected", tone: "muted" },
  failed: { label: "Unreadable", tone: "bad" },
  open: { label: "In progress", tone: "info" },
};

const TONES: Record<Tone, string> = {
  neutral: "bg-subtle text-text-2 ring-border-strong",
  info: "bg-primary-soft text-primary ring-primary-line",
  warn: "bg-warn-soft text-warn ring-warn-line",
  ok: "bg-ok-soft text-ok ring-ok-line",
  okSolid: "bg-ok text-white ring-ok",
  bad: "bg-bad-soft text-bad ring-bad-line",
  muted: "bg-subtle text-text-3 ring-border",
};

/** Status pill: colour plus a word, never colour alone. */
export function StatusBadge({ status }: { status: Status }) {
  const s = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        TONES[s.tone],
      )}
    >
      {status === "processing" && (
        <span className="h-1.5 w-1.5 rounded-full bg-primary motion-safe:animate-pulse" aria-hidden />
      )}
      {s.label}
    </span>
  );
}
