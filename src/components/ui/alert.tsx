import { CircleAlert, X } from "lucide-react";
import { cn } from "@/src/lib/cn";

/** A red error message, optionally dismissible. */
export function Alert({ message, onClose, className }: { message: string; onClose?: () => void; className?: string }) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2.5 rounded-panel border border-neg-line bg-neg-soft px-3 py-2 text-data text-neg",
        className,
      )}
    >
      <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="flex-1">{message}</span>
      {onClose && (
        <button onClick={onClose} className="shrink-0 rounded-ctl p-0.5 hover:bg-neg/10" aria-label="Dismiss">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
