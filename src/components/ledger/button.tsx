import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/src/lib/cn";

type Variant = "primary" | "secondary" | "danger" | "danger-quiet" | "ghost";

const VARIANTS: Record<Variant, string> = {
  primary: "l-btn-primary",
  secondary: "l-btn-secondary",
  danger: "l-btn-danger",
  "danger-quiet": "l-btn-danger-quiet",
  ghost: "l-btn-ghost",
};

/** The one button. `loading` keeps the width, shows a spinner and blocks a second click. */
export function Button({
  variant = "secondary",
  loading = false,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button
      type={type}
      className={cn(VARIANTS[variant], className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Loader2 aria-hidden className="h-3.5 w-3.5 motion-safe:animate-spin" />}
      {children}
    </button>
  );
}

/** Square icon button; the label is required, shown as the tooltip and read by screen readers. */
export function IconButton({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cn(
        "grid h-8 w-8 place-items-center rounded-ctl text-ink-2 transition-colors duration-100 hover:bg-sunken hover:text-ink disabled:cursor-not-allowed disabled:text-line-strong disabled:hover:bg-transparent",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
