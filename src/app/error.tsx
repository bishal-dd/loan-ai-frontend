"use client";

import { StatusPage } from "@/src/components/ui";

/** Any unexpected error inside a page. The header stays; the details go to the browser console for IT. */
export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  console.error(error.digest ?? "", error.message); // no applicant data is put in error messages by the app
  return (
    <StatusPage
      kind="error"
      title="Something went wrong"
      message="This page couldn't be shown. Your saved work is not affected. Try again, or go back to the applications."
    >
      <button type="button" onClick={reset} className="l-btn-primary">
        Try again
      </button>
    </StatusPage>
  );
}
