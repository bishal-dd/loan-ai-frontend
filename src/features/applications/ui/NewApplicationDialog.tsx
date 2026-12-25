"use client";

import { Plus, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/src/components/ledger";
import { routes } from "@/src/config/routes";
import { cn } from "@/src/lib/cn";
import { useProducts } from "@/src/features/products/hooks/useProducts";
import { CATEGORY_LABELS, type Category, type Product } from "@/src/features/products/types/product";
import { useCreateApplication } from "../hooks/useCreateApplication";

const DEFAULT_PRODUCT = "consumer_loan";

/**
 * "New application": the applicant and reference first, then the loan type. Personal / Business tabs use the
 * same segmented control as the queue's filter; the search looks through every loan type.
 */
export function NewApplicationDialog() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<Category>("personal");
  const [productKey, setProductKey] = useState(DEFAULT_PRODUCT);
  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const [query, setQuery] = useState("");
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

  const needle = query.trim().toLowerCase();
  // Searching looks through both categories; otherwise the tab picks one.
  const shown = (products.data ?? []).filter((p) =>
    needle ? `${p.name} ${p.summary}`.toLowerCase().includes(needle) : p.category === category,
  );
  const chosen = products.data?.find((p) => p.key === productKey);

  function pickCategory(c: Category) {
    setCategory(c);
    setQuery("");
    // Keep the choice if it is in this category, else pick the first product in it
    const first = (products.data ?? []).find((p) => p.category === c);
    if (chosen?.category !== c && first) setProductKey(first.key);
  }

  // Each time the dialog opens it starts fresh: an earlier "Creating…" (kept while the app opened the new
  // application) or error must not carry over, or the button would spin and ignore clicks.
  function start() {
    create.reset();
    setName("");
    setReference("");
    setQuery("");
    setOpen(true);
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
      <button onClick={start} className="l-btn-primary">
        <Plus aria-hidden className="h-4 w-4" />
        New application
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-labelledby="new-app-heading"
        className="m-auto w-[min(640px,calc(100vw-2rem))] rounded-panel border border-line bg-panel p-0 text-ink shadow-modal backdrop:bg-ink/40"
      >
        <form onSubmit={submit} className="flex h-[min(640px,90dvh)] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5">
            <div>
              <h2 id="new-app-heading" className="text-title font-semibold">
                New loan application
              </h2>
              <p className="text-data text-ink-2">The loan type decides which documents to collect.</p>
            </div>
            <IconButton label="Close" onClick={() => setOpen(false)} className="-mr-2">
              <X className="h-4 w-4" />
            </IconButton>
          </div>

          <div className="grid gap-3 border-b border-line px-5 py-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-data font-medium">Applicant&apos;s full name</span>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sonam Choden"
                className="l-input"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-data font-medium">Reference no.</span>
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. LN-2026-001"
                className="l-input"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 px-5 pt-3">
            <span className="text-data font-medium">Loan type</span>
            <div role="tablist" aria-label="Loan category" className="flex rounded-ctl border border-line-strong p-0.5">
              {(["personal", "business"] as const).map((c) => {
                const on = !needle && category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => pickCategory(c)}
                    className={cn(
                      "flex h-7 items-center rounded-ctl px-2.5 text-data font-medium",
                      on ? "bg-accent text-white" : "text-ink-2 hover:bg-sunken hover:text-ink",
                    )}
                  >
                    {CATEGORY_LABELS[c]}
                  </button>
                );
              })}
            </div>
            <label className="flex h-8 w-full items-center gap-2 rounded-ctl border border-line-strong bg-panel px-2.5 focus-within:border-accent focus-within:outline-2 focus-within:outline-accent/25 sm:ml-auto sm:w-56">
              <Search aria-hidden className="h-4 w-4 shrink-0 text-ink-3" />
              <span className="sr-only">Search loan types</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search loan types"
                className="min-w-0 flex-1 bg-transparent text-data placeholder:text-ink-3 focus:outline-none"
              />
            </label>
          </div>

          {/* A fieldset doesn't shrink inside a flex column, so the scrolling box is a div around it */}
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
            <fieldset>
              <legend className="sr-only">Loan type</legend>
              {products.isPending ? (
                <p className="text-data text-ink-3">Loading the loan types…</p>
              ) : products.error ? (
                <p className="rounded-ctl border border-neg-line bg-neg-soft px-3 py-2 text-data text-neg">
                  The loan types couldn&apos;t be loaded: {products.error.message}
                </p>
              ) : shown.length === 0 ? (
                <p className="text-data text-ink-2">No loan type matches “{query.trim()}”.</p>
              ) : (
                <ul className="divide-y divide-line rounded-panel border border-line">
                  {shown.map((p) => (
                    <ProductOption
                      key={p.key}
                      p={p}
                      checked={p.key === productKey}
                      showCategory={!!needle}
                      onPick={() => setProductKey(p.key)}
                    />
                  ))}
                </ul>
              )}
            </fieldset>
          </div>

          <div className="space-y-2 border-t border-line bg-page px-5 py-3">
            {create.error && (
              <p className="rounded-ctl border border-neg-line bg-neg-soft px-3 py-2 text-data text-neg">
                {create.error.message}
              </p>
            )}
            <div className="flex items-center justify-end gap-2">
              <Button onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={!chosen} loading={create.isPending || create.isSuccess}>
                Create {chosen?.name ?? "application"}
              </Button>
            </div>
          </div>
        </form>
      </dialog>
    </>
  );
}

function ProductOption({
  p,
  checked,
  showCategory,
  onPick,
}: {
  p: Product;
  checked: boolean;
  showCategory: boolean;
  onPick: () => void;
}) {
  const required = p.requirements.filter((r) => r.required);
  const automatic = required.filter((r) => r.ai_reads).length;
  return (
    <li>
      <label
        className={cn(
          "flex cursor-pointer items-start gap-3 px-3 py-2 text-data",
          checked ? "bg-accent-soft" : "hover:bg-sunken",
        )}
      >
        <input type="radio" name="product" checked={checked} onChange={onPick} className="mt-0.5 accent-accent" />
        <span className="grid min-w-0 flex-1 gap-x-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <span className="min-w-0">
            <span className="block font-medium text-ink">
              {p.name}
              {showCategory && <span className="font-normal text-ink-3">, {CATEGORY_LABELS[p.category].toLowerCase()}</span>}
            </span>
            <span className="block text-xs text-ink-2">{p.summary}</span>
          </span>
          <span className="text-xs whitespace-nowrap text-ink-3 sm:text-right">
            {required.length} document{required.length === 1 ? "" : "s"}, {automatic} read automatically
            {p.rating === "none" && <span className="block">Not scored</span>}
          </span>
        </span>
      </label>
    </li>
  );
}
