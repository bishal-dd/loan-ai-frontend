import { CircleAlert, X } from "lucide-react";
import { cn } from "@/src/lib/cn";

/** A red error message, optionally dismissible. */
export function Alert({ message, onClose, className }: { message: string; onClose?: () => void; className?: string }) {
  return (
    <div
      role="alert"
      className={cn("flex items-start gap-3 rounded-xl border border-bad-line bg-bad-soft px-4 py-3 text-sm text-bad", className)}
    >
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="flex-1">{message}</span>
      {onClose && (
        <button onClick={onClose} className="shrink-0 rounded p-0.5 hover:bg-bad/10" aria-label="Dismiss">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
