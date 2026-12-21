"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createApplication } from "@/lib/api";

export function NewApplicationForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const app = await createApplication({
        applicant_name: name.trim() || undefined,
        reference: reference.trim() || undefined,
      });
      router.push(`/applications/${app.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="relative flex flex-wrap items-center gap-2 text-sm">
      <input
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        placeholder="Loan reference"
        className="w-36 rounded border border-zinc-300 bg-white px-2 py-1.5"
      />
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Applicant name"
        className="w-48 rounded border border-zinc-300 bg-white px-2 py-1.5"
      />
      <button
        disabled={busy}
        className="rounded bg-zinc-900 px-3 py-1.5 font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
      >
        {busy ? "Creating…" : "New application"}
      </button>
      {error && <p className="absolute top-full right-0 mt-1 text-red-700">{error}</p>}
    </form>
  );
}
