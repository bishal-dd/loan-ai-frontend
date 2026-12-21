import type { AppStatus, DocStatus } from "@/lib/api";

const STYLES: Record<DocStatus | AppStatus, { label: string; className: string }> = {
  queued: { label: "Queued", className: "bg-zinc-100 text-zinc-700" },
  processing: { label: "Reading…", className: "bg-sky-100 text-sky-800" },
  needs_review: { label: "Needs review", className: "bg-amber-100 text-amber-900" },
  ready: { label: "Ready", className: "bg-emerald-100 text-emerald-800" },
  approved: { label: "Approved", className: "bg-emerald-600 text-white" },
  rejected: { label: "Rejected", className: "bg-zinc-300 text-zinc-800" },
  failed: { label: "Failed", className: "bg-red-100 text-red-800" },
  open: { label: "Open", className: "bg-sky-100 text-sky-800" },
};

export function StatusBadge({ status }: { status: DocStatus | AppStatus }) {
  const s = STYLES[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${s.className}`}>
      {s.label}
    </span>
  );
}
