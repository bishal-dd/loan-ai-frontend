import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { routes } from "@/src/config/routes";

/** App mark and name, linking home. The long name shortens on phones. */
export function Logo() {
  return (
    <Link href={routes.home} className="flex min-w-0 items-center gap-3 rounded-lg">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand text-white">
        <ShieldCheck className="h-5 w-5" />
      </span>
      <span className="leading-tight">
        <span className="block whitespace-nowrap text-[15px] font-semibold tracking-tight">
          Loan <span className="hidden sm:inline">document </span>review
        </span>
        <span className="hidden text-xs text-text-3 sm:block">AI reads the documents. You make the decision.</span>
      </span>
    </Link>
  );
}
