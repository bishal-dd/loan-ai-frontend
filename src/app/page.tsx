import { PageContainer } from "@/src/components/ui";
import { Suspense } from "react";
import { ApplicationsPage } from "@/src/features/applications/ApplicationsPage";
import { applicationQueries } from "@/src/features/applications/hooks/applicationQueries";
import { productQueries } from "@/src/features/products/hooks/productQueries";
import { Prefetch } from "@/src/lib/prefetch";

// Live data (fetched on the server for each request), and the list reads ?status= and ?q=: inside Suspense.
export default function Page() {
  return (
    <PageContainer>
      <Suspense>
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
    </PageContainer>
  );
}
