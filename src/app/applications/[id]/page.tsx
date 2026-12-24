import { PageContainer } from "@/src/components/ui";
import { Suspense } from "react";
import { ApplicationPage } from "@/src/features/applications/ApplicationPage";
import { applicationQueries } from "@/src/features/applications/hooks/applicationQueries";
import { Prefetch } from "@/src/lib/prefetch";

export default function Page({ params }: PageProps<"/applications/[id]">) {
  return (
    <PageContainer>
      <Suspense>
        <Loader params={params} />
      </Suspense>
    </PageContainer>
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
