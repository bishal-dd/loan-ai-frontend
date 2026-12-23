import { Suspense } from "react";
import { ApplicationsPage } from "@/src/features/applications/ApplicationsPage";
import { applicationQueries } from "@/src/features/applications/hooks/applicationQueries";
import { Prefetch } from "@/src/lib/prefetch";

// Live data (fetched on the server for each request), and the list reads ?status= and ?q=: inside Suspense.
export default function Page() {
  return (
    <Suspense>
      <Prefetch load={(qc) => qc.prefetchQuery(applicationQueries.list())}>
        <ApplicationsPage />
      </Prefetch>
    </Suspense>
  );
}
