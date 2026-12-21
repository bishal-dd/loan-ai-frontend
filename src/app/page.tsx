import Link from "next/link";
import { Suspense } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import { listApplications, type AppStatus, type DocStatus } from "@/lib/api";
import { NewApplicationForm } from "./NewApplicationForm";

const TABS: { label: string; status?: AppStatus }[] = [
  { label: "Open", status: "open" },
  { label: "Approved", status: "approved" },
  { label: "All" },
];

export default function ApplicationsPage({ searchParams }: PageProps<"/">) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold">Applications</h1>
        <NewApplicationForm />
      </div>
      {/* Live data: streamed in, never cached. */}
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <ApplicationsTable searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ApplicationsTable({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  const tab = typeof params.status === "string" ? params.status : "open";
  const status = TABS.find((t) => t.status === tab)?.status;

  let apps;
  try {
    apps = await listApplications(status);
  } catch (e) {
    return (
      <p className="rounded border border-red-200 bg-red-50 p-4 text-red-800">
        Could not load applications: {(e as Error).message}. Is the API running?
      </p>
    );
  }

  return (
    <>
      <nav className="flex gap-1 border-b border-zinc-200">
        {TABS.map((t) => {
          const value = t.status ?? "all";
          const active = value === (status ?? "all");
          return (
            <Link
              key={value}
              href={`/?status=${value}`}
              className={`-mb-px border-b-2 px-3 py-2 text-sm ${
                active ? "border-zinc-900 font-medium" : "border-transparent text-zinc-500 hover:text-zinc-900"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {apps.length === 0 ? (
        <p className="text-zinc-500">No applications here yet.</p>
      ) : (
        <table className="w-full overflow-hidden rounded-lg bg-white text-sm shadow-sm">
          <thead className="bg-zinc-100 text-left text-zinc-600">
            <tr>
              <th className="px-4 py-2 font-medium">Reference</th>
              <th className="px-4 py-2 font-medium">Applicant</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium">Documents</th>
              <th className="px-4 py-2 font-medium">Checks</th>
              <th className="px-4 py-2 font-medium">Created</th>
            </tr>
          </thead>
          <tbody>
            {apps.map((a) => {
              const errors = a.checks.filter((c) => c.severity === "error");
              const warnings = a.checks.filter((c) => c.severity === "warning");
              return (
                <tr key={a.id} className="border-t border-zinc-100 hover:bg-zinc-50">
                  <td className="px-4 py-2">
                    <Link href={`/applications/${a.id}`} className="font-medium text-sky-700 hover:underline">
                      {a.reference || a.id.slice(0, 8)}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{a.applicant_name || <span className="text-zinc-400">—</span>}</td>
                  <td className="px-4 py-2">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(a.counts).map(([s, n]) => (
                        <span key={s} className="flex items-center gap-1">
                          <StatusBadge status={s as DocStatus} />
                          <span className="text-zinc-500">×{n}</span>
                        </span>
                      ))}
                      {a.documents.length === 0 && <span className="text-zinc-400">none</span>}
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    {errors.length > 0 ? (
                      <span className="text-red-700" title={errors.map((c) => c.message).join("\n")}>
                        ⚠ {errors.length} error{errors.length > 1 ? "s" : ""}
                      </span>
                    ) : warnings.length > 0 ? (
                      <span className="text-amber-700" title={warnings.map((c) => c.message).join("\n")}>
                        {warnings.length} warning{warnings.length > 1 ? "s" : ""}
                      </span>
                    ) : (
                      <span className="text-zinc-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-zinc-500">{new Date(a.created_at).toLocaleDateString("en-GB")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
