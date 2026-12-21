import Link from "next/link";
import { Suspense } from "react";
import { ApiError, getApplication, getDocument } from "@/lib/api";
import { DocumentReview } from "./DocumentReview";

// Screen 3: the review page. Loads the document (with page text) and its application (for prev/next and the lock).
export default function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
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
    const msg = e instanceof ApiError && e.status === 404 ? "Document not found." : (e as Error).message;
    return (
      <div className="space-y-4">
        <Link href="/" className="text-sm text-sky-700 hover:underline">
          ← Applications
        </Link>
        <p className="rounded border border-red-200 bg-red-50 p-4 text-red-800">{msg}</p>
      </div>
    );
  }
  return <DocumentReview key={doc.id} initialDoc={doc} initialApp={app} />;
}
