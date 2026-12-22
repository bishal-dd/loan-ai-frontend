import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft } from "@/components/Icons";
import { ApiError, getApplication } from "@/lib/api";
import { ApplicationView } from "./ApplicationView";

// Screen 2: one application. The first load happens on the server; ApplicationView then takes over
// (uploads, polling while documents are read, approve, export, audit trail).
export default function ApplicationPage({ params }: PageProps<"/applications/[id]">) {
  return (
    <div className="space-y-5">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-text-2 hover:text-primary">
        <ChevronLeft className="h-4 w-4" /> All applications
      </Link>
      <Suspense fallback={<p className="text-text-3">Loading application…</p>}>
        <ApplicationLoader params={params} />
      </Suspense>
    </div>
  );
}

async function ApplicationLoader({ params }: Pick<PageProps<"/applications/[id]">, "params">) {
  const { id } = await params;
  let app;
  try {
    app = await getApplication(id);
  } catch (e) {
    const msg = e instanceof ApiError && e.status === 404 ? "This application doesn't exist." : (e as Error).message;
    return <p className="card border-bad-line bg-bad-soft p-4 text-sm text-bad">{msg}</p>;
  }
  return <ApplicationView key={app.id} initial={app} />;
}
