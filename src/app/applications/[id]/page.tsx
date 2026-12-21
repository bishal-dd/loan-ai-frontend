import Link from "next/link";
import { Suspense } from "react";
import { ApiError, getApplication } from "@/lib/api";
import { ApplicationView } from "./ApplicationView";

// Screen 2: one application. The first load happens on the server; ApplicationView then takes over
// (uploads, polling while documents are read, approve, export, audit trail).
export default function ApplicationPage({ params }: PageProps<"/applications/[id]">) {
  return (
    <div className="space-y-6">
      <Link href="/" className="text-sm text-sky-700 hover:underline">
        ← Applications
      </Link>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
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
    const msg = e instanceof ApiError && e.status === 404 ? "Application not found." : (e as Error).message;
    return <p className="rounded border border-red-200 bg-red-50 p-4 text-red-800">{msg}</p>;
  }
  return <ApplicationView key={app.id} initial={app} />;
}
