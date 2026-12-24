import { Suspense } from "react";
import { ApplicationPage, PageSkeleton } from "@/src/features/applications/ApplicationPage";
import { applicationQueries } from "@/src/features/applications/hooks/applicationQueries";
import { Prefetch } from "@/src/lib/prefetch";

export default function Page({ params }: PageProps<"/applications/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Loader params={params} />
    </Suspense>
  );
}

async function Loader({
  params,
}: Pick<PageProps<"/applications/[id]">, "params">) {
  const { id } = await params;
  return (
    <Prefetch load={(qc) => qc.prefetchQuery(applicationQueries.detail(id))}>
      <ApplicationPage key={id} id={id} />
    </Prefetch>
  );
}
