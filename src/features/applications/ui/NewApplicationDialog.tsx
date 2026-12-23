"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { routes } from "@/src/config/routes";
import { useCreateApplication } from "../hooks/useCreateApplication";

/** "New application" button that opens a small form in a dialog. */
export function NewApplicationDialog() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const create = useCreateApplication();

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    // The page can be hidden and shown again (React keeps visited pages alive), which re-runs this
    // effect while the dialog is still open: close it first, then open it as a modal again.
    if (open) {
      if (d.open) d.close();
      d.showModal();
    } else if (d.open) d.close();
    return () => {
      if (d.open) d.close();
    };
  }, [open]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    create.mutate(
      { applicant_name: name.trim() || undefined, reference: reference.trim() || undefined },
      { onSuccess: (app) => router.push(routes.application(app.id)) },
    );
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary">
        <Plus className="h-4 w-4" />
        New application
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        className="m-auto w-full max-w-md rounded-xl border border-border p-0 shadow-xl backdrop:bg-text/40"
      >
        <form onSubmit={submit} className="space-y-5 p-6">
          <div>
            <h2 className="text-lg font-semibold">New loan application</h2>
            <p className="mt-1 text-sm text-text-2">You&apos;ll upload the documents on the next screen.</p>
          </div>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Applicant&apos;s full name</span>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sonam Choden"
              className="input"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Loan reference</span>
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. LN-2026-001"
              className="input"
            />
          </label>
          {create.error && <p className="rounded-md bg-bad-soft px-3 py-2 text-sm text-bad">{create.error.message}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-quiet">
              Cancel
            </button>
            <button disabled={create.isPending || create.isSuccess} className="btn-primary">
              {create.isPending || create.isSuccess ? "Creating…" : "Create and add documents"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
