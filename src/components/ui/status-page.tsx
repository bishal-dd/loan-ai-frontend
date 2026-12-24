import { CircleAlert, FileQuestion } from "lucide-react";
import Link from "next/link";
import { routes } from "@/src/config/routes";

/**
 * One layout for "not found" and "something went wrong": left-aligned under the header like every other
 * page, a short heading, one plain sentence, and the ways forward. "Back to Applications" is always there.
 */
export function StatusPage({
  kind,
  title,
  message,
  children,
}: {
  kind: "missing" | "error";
  title: string;
  message: string;
  /** Extra actions before "Back to Applications", e.g. a "Try again" button. */
  children?: React.ReactNode;
}) {
  const Icon = kind === "missing" ? FileQuestion : CircleAlert;
  return (
    <div className="px-4 py-4">
      <section
        role={kind === "error" ? "alert" : undefined}
        aria-labelledby="status-heading"
        className="max-w-xl space-y-3 rounded-panel border border-line bg-panel px-4 py-4"
      >
        <div className="flex items-start gap-3">
          <Icon
            aria-hidden
            className={
              kind === "error"
                ? "mt-1 h-5 w-5 shrink-0 text-neg"
                : "mt-1 h-5 w-5 shrink-0 text-ink-3"
            }
          />
          <div className="space-y-1">
            <h1
              id="status-heading"
              className="text-heading font-semibold text-ink"
            >
              {title}
            </h1>
            <p className="text-body text-ink-2">{message}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pl-8">
          {children}
          <Link
            href={routes.home}
            className={children ? "l-btn-secondary" : "l-btn-primary"}
          >
            Back to Applications
          </Link>
        </div>
      </section>
    </div>
  );
}
