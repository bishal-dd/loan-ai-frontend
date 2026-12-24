import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { routes } from "@/src/config/routes";

/** App mark and name, linking home. */
export function Logo() {
  return (
    <Link href={routes.home} className="flex min-w-0 items-center gap-2 rounded-ctl">
      <span className="grid h-7 w-7 place-items-center rounded-ctl bg-accent text-white">
        <ShieldCheck aria-hidden className="h-4 w-4" />
      </span>
      <span className="whitespace-nowrap text-body font-semibold text-ink">
        Loan <span className="hidden sm:inline">document </span>review
      </span>
    </Link>
  );
}
