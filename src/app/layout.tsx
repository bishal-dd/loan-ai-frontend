import type { Metadata } from "next";
import { Logo } from "@/src/components/ui";
import { UserBox } from "@/src/features/shared/components/UserBox";
import "./globals.css";
import { Providers } from "./providers";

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
            <Logo />
            <UserBox />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1280px] flex-1 px-6 py-8">
          <Providers>{children}</Providers>
        </main>
      </body>
    </html>
  );
}
