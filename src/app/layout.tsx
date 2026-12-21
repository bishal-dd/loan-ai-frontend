import type { Metadata } from "next";
import Link from "next/link";
import { UserBox } from "@/components/UserBox";
import "./globals.css";

export const metadata: Metadata = {
  title: "Loan document review",
  description: "Review documents read by GLM-OCR",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="bg-zinc-900 text-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
            <Link href="/" className="font-semibold">
              Loan document review
            </Link>
            <UserBox />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
