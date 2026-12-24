import { Suspense } from "react";
import { applicationQueries } from "@/src/features/applications/hooks/applicationQueries";
import { DocumentReviewPage, WorkspaceSkeleton } from "@/src/features/documents/DocumentReviewPage";
import { documentQueries } from "@/src/features/documents/hooks/documentQueries";
import { Prefetch } from "@/src/lib/prefetch";

export default function Page({ params }: PageProps<"/documents/[id]">) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <Loader params={params} />
    </Suspense>
  );
}

async function Loader({ params }: Pick<PageProps<"/documents/[id]">, "params">) {
  const { id } = await params;
  return (
    <Prefetch
      load={async (qc) => {
        // The document first: it says which application it belongs to (for prev/next and the lock).
        const doc = await qc.fetchQuery(documentQueries.detail(id));
        await qc.prefetchQuery(applicationQueries.detail(doc.application_id));
      }}
    >
      <DocumentReviewPage key={id} id={id} />
    </Prefetch>
  );
}
