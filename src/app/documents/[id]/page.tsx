import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft } from "@/components/Icons";
import { ApiError, getApplication, getDocument } from "@/lib/api";
import { DocumentReview } from "./DocumentReview";

// Screen 3: the review page. Loads the document (with page text) and its application (for prev/next and the lock).
export default function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  return (
    <Suspense fallback={<p className="text-text-3">Loading document…</p>}>
      <DocumentLoader params={params} />
    </Suspense>
  );
}

async function DocumentLoader({ params }: Pick<PageProps<"/documents/[id]">, "params">) {
  const { id } = await params;
  let doc, app;
  try {
    doc = await getDocument(id);
    app = await getApplication(doc.application_id);
  } catch (e) {
    const msg = e instanceof ApiError && e.status === 404 ? "This document doesn't exist." : (e as Error).message;
    return (
      <div className="space-y-4">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-text-2 hover:text-primary">
          <ChevronLeft className="h-4 w-4" /> All applications
        </Link>
        <p className="card border-bad-line bg-bad-soft p-4 text-sm text-bad">{msg}</p>
      </div>
    );
  }
  return <DocumentReview key={doc.id} initialDoc={doc} initialApp={app} />;
}
