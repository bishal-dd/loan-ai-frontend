"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { routes } from "@/src/config/routes";
import { cn } from "@/src/lib/cn";
import { useProducts } from "@/src/features/products/hooks/useProducts";
import { CATEGORY_LABELS, type Category, type Product } from "@/src/features/products/types/product";
import { useCreateApplication } from "../hooks/useCreateApplication";

const DEFAULT_PRODUCT = "consumer_loan";

/** "New application" button: pick Personal or Business, the loan product, then the applicant. */
export function NewApplicationDialog() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<Category>("personal");
  const [productKey, setProductKey] = useState(DEFAULT_PRODUCT);
  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const products = useProducts();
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

  const shown = (products.data ?? []).filter((p) => p.category === category);
  const chosen = products.data?.find((p) => p.key === productKey);

  function pickCategory(c: Category) {
    setCategory(c);
    // Keep the choice if it is in this category, else pick the first product in it
    const first = (products.data ?? []).find((p) => p.category === c);
    if (chosen?.category !== c && first) setProductKey(first.key);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    create.mutate(
      { applicant_name: name.trim() || undefined, reference: reference.trim() || undefined, product_key: productKey },
      { onSuccess: (app) => router.push(routes.application(app.id)) },
    );
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="l-btn-primary">
        <Plus className="h-4 w-4" />
        New application
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-labelledby="new-app-heading"
        className="m-auto w-full max-w-xl rounded-xl border border-border p-0 shadow-xl backdrop:bg-text/40"
      >
        <form onSubmit={submit} className="flex max-h-[90dvh] flex-col">
          <div className="border-b border-border px-6 pt-6 pb-4">
            <h2 id="new-app-heading" className="text-lg font-semibold">
              New loan application
            </h2>
            <p className="mt-1 text-sm text-text-2">Choose the loan. Its document checklist comes next.</p>
            <div role="tablist" aria-label="Loan category" className="mt-4 inline-flex rounded-lg bg-subtle p-1">
              {(["personal", "business"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  role="tab"
                  aria-selected={category === c}
                  onClick={() => pickCategory(c)}
                  className={cn(
                    "rounded-md px-4 py-1.5 text-sm font-medium",
                    category === c ? "bg-surface text-text shadow-sm" : "text-text-2 hover:text-text",
                  )}
                >
                  {CATEGORY_LABELS[c]} loans
                </button>
              ))}
            </div>
          </div>

          {/* A fieldset doesn't shrink inside a flex column, so the scrolling box is a div around it */}
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <fieldset>
            <legend className="sr-only">{CATEGORY_LABELS[category]} loan product</legend>
            {products.isPending ? (
              <p className="text-sm text-text-3">Loading the loan products…</p>
            ) : products.error ? (
              <p className="rounded-md bg-bad-soft px-3 py-2 text-sm text-bad">
                Couldn&apos;t load the loan products. {products.error.message}
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {shown.map((p) => (
                  <ProductOption key={p.key} p={p} checked={p.key === productKey} onPick={() => setProductKey(p.key)} />
                ))}
              </ul>
            )}
          </fieldset>
          </div>

          <div className="space-y-4 border-t border-border bg-surface px-6 py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Applicant&apos;s full name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sonam Choden" className="input" />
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
            </div>
            {create.error && <p className="rounded-md bg-bad-soft px-3 py-2 text-sm text-bad">{create.error.message}</p>}
            <div className="flex items-center justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-quiet">
                Cancel
              </button>
              <button disabled={!chosen || create.isPending || create.isSuccess} className="btn-primary">
                {create.isPending || create.isSuccess ? "Creating…" : `Create ${chosen?.name ?? "application"}`}
              </button>
            </div>
          </div>
        </form>
      </dialog>
    </>
  );
}

function ProductOption({ p, checked, onPick }: { p: Product; checked: boolean; onPick: () => void }) {
  const required = p.requirements.filter((r) => r.required);
  const aiReads = required.filter((r) => r.ai_reads).length;
  return (
    <li>
      <label
        className={cn(
          "flex h-full cursor-pointer gap-3 rounded-lg border px-3 py-2.5",
          checked ? "border-primary bg-primary-soft" : "border-border hover:border-border-strong",
        )}
      >
        <input type="radio" name="product" checked={checked} onChange={onPick} className="mt-1 accent-primary" />
        <span className="min-w-0">
          <span className="block text-sm font-medium text-text">{p.name}</span>
          <span className="block text-xs text-text-2">{p.summary}</span>
          <span className="mt-1 block text-xs text-text-3">
            {required.length} document{required.length === 1 ? "" : "s"}, {aiReads} read by AI
            {p.rating === "none" && ", not scored"}
          </span>
        </span>
      </label>
    </li>
  );
}
