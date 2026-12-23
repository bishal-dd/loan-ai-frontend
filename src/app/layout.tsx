import type { Metadata } from "next";
import Link from "next/link";
import { ShieldIcon } from "@/components/Icons";
import { UserBox } from "@/components/UserBox";
import "./globals.css";

export const metadata: Metadata = {
  title: "Loan document review",
  description: "Read, check and approve loan documents, fully inside the bank",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      {/* Browser extensions (e.g. ColorZilla adds cz-shortcut-listen) edit <body> before React loads;
          this ignores those extra attributes on <body> only. Real mismatches inside the app still show. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:rounded focus:bg-surface focus:p-2">
          Skip to content
        </a>
        <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-6">
            <Link href="/" className="flex min-w-0 items-center gap-3 rounded-lg">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand text-white">
                <ShieldIcon className="h-5 w-5" />
              </span>
              <span className="leading-tight">
                <span className="block whitespace-nowrap text-[15px] font-semibold tracking-tight">
                  Loan <span className="hidden sm:inline">document </span>review
                </span>
                <span className="hidden text-xs text-text-3 sm:block">AI reads the documents. You make the decision.</span>
              </span>
            </Link>
            <UserBox />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1280px] flex-1 px-6 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
