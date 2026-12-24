"use client";

import "./globals.css";
import { StatusPage } from "@/src/components/ui";

/** An error in the app's frame itself (the header): it replaces the whole page, so it brings its own html. */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <StatusPage
          kind="error"
          title="Something went wrong"
          message="The app couldn't be shown. Your saved work is not affected. Try again, or go back to the applications."
        >
          <button type="button" onClick={reset} className="l-btn-primary">
            Try again
          </button>
        </StatusPage>
      </body>
    </html>
  );
}
