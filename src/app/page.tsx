import { Suspense } from "react";
import { ApplicationsPage, QueueSkeleton } from "@/src/features/applications/ApplicationsPage";
import { applicationQueries } from "@/src/features/applications/hooks/applicationQueries";
import { productQueries } from "@/src/features/products/hooks/productQueries";
import { Prefetch } from "@/src/lib/prefetch";

// Live data, fetched on the server for each request; the skeleton shows meanwhile.
export default function Page() {
  return (
    <div className="px-4 py-4">
      <Suspense fallback={<QueueSkeleton />}>
        <Prefetch
          load={(qc) =>
            Promise.all([
              qc.prefetchQuery(applicationQueries.list()),
              qc.prefetchQuery(productQueries.list()),
            ])
          }
        >
          <ApplicationsPage />
        </Prefetch>
      </Suspense>
    </div>
  );
}
