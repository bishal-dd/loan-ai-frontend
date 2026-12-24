"use client";

import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { Badge, Button, IconButton } from "@/src/components/ledger";
import { routes } from "@/src/config/routes";
import { cn } from "@/src/lib/cn";
import { formatDate, nu } from "@/src/lib/format";
import { useApplications } from "./hooks/useApplications";
import { attention, isWaiting, status } from "./queue/queueRow";
import {
  setQueue,
  useQueueState,
  type Filter,
  type QueueState,
  type SortKey,
} from "./queue/queueState";
import type { Application } from "./types/application";
import { NewApplicationDialog } from "./ui/NewApplicationDialog";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "action", label: "Needs action" },
  { value: "waiting", label: "Being read" },
  { value: "approved", label: "Approved" },
  { value: "returned", label: "Returned" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
];

const matchesFilter: Record<Filter, (a: Application) => boolean> = {
  action: (a) => a.status === "open" && !isWaiting(a),
  waiting: (a) => isWaiting(a),
  approved: (a) => a.status === "approved",
  returned: (a) => a.status === "returned",
  rejected: (a) => a.status === "rejected",
  all: () => true,
};

const COLUMNS: { key: SortKey; label: string; align?: "right" }[] = [
  { key: "applicant", label: "Applicant" },
  { key: "reference", label: "Reference no." },
  { key: "product", label: "Loan type" },
  { key: "amount", label: "Amount", align: "right" },
  { key: "attention", label: "Needs attention", align: "right" },
  { key: "received", label: "Received", align: "right" },
];

const sortValue: Record<SortKey, (a: Application) => string | number> = {
  applicant: (a) => (a.applicant_name ?? "").toLowerCase(),
  reference: (a) => a.reference ?? "",
  product: (a) => a.product.name.toLowerCase(),
  amount: (a) => a.loan?.amount ?? -1,
  attention: (a) => attention(a).total,
  received: (a) => a.created_at,
};

/** Screen 1: the officer's queue. One dense table; the officer works down it. */
export function ApplicationsPage() {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-heading font-semibold text-ink">Applications</h1>
        <NewApplicationDialog />
      </div>
      <Queue />
    </div>
  );
}

function Queue() {
  const { applications: all, isPending, error, refetch } = useApplications();
  const q = useQueueState();

  const needle = q.search.trim().toLowerCase();
  const filtered = all
    .filter(matchesFilter[q.filter])
    .filter(
      (a) =>
        !needle ||
        `${a.applicant_name ?? ""} ${a.reference ?? ""} ${a.product.name}`
          .toLowerCase()
          .includes(needle),
    );
  const get = sortValue[q.sort.key];
  const sorted = [...filtered].sort((x, y) => {
    const a = get(x);
    const b = get(y);
    const c = a < b ? -1 : a > b ? 1 : 0;
    return (
      (q.sort.dir === "asc" ? c : -c) ||
      x.created_at.localeCompare(y.created_at)
    );
  });
  const pages = Math.max(1, Math.ceil(sorted.length / q.pageSize));
  const page = Math.min(q.page, pages);
  const rows = sorted.slice((page - 1) * q.pageSize, page * q.pageSize);
  const counts = Object.fromEntries(
    FILTERS.map((f) => [f.value, all.filter(matchesFilter[f.value]).length]),
  );

  return (
    <section
      aria-label="Application queue"
      className="rounded-panel border border-line bg-panel"
    >
      <Toolbar q={q} counts={counts} disabled={isPending || !!error} />

      {isPending ? (
        <LoadingRows />
      ) : error ? (
        <div
          role="alert"
          className="flex items-start gap-3 px-4 py-6 text-body"
        >
          <CircleAlert
            aria-hidden
            className="mt-0.5 h-4 w-4 shrink-0 text-neg"
          />
          <div className="space-y-2">
            <p className="font-medium text-ink">
              The application list couldn&apos;t be loaded.
            </p>
            <p className="text-ink-2">
              The review service isn&apos;t answering ({error.message}). Check
              that the backend is running, then try again.
            </p>
            <Button onClick={() => refetch()}>Try again</Button>
          </div>
        </div>
      ) : all.length === 0 ? (
        <Empty
          title="No applications yet"
          body="Start one with New application: pick the loan product, then upload the applicant's documents."
        />
      ) : sorted.length === 0 ? (
        <Empty
          title={
            needle
              ? `No applications match “${q.search.trim()}”`
              : `Nothing in “${label(q.filter)}”`
          }
          body={
            needle
              ? "Check the spelling, or search all applications."
              : "Other filters may have applications."
          }
          action={
            <Button onClick={() => setQueue({ search: "", filter: "all" })}>
              {needle ? "Clear the search" : "Show all applications"}
            </Button>
          }
        />
      ) : (
        <>
          <Table rows={rows} q={q} />
          <Pager
            total={sorted.length}
            page={page}
            pages={pages}
            pageSize={q.pageSize}
          />
        </>
      )}
    </section>
  );
}

const label = (f: Filter) => FILTERS.find((x) => x.value === f)!.label;

function Toolbar({
  q,
  counts,
  disabled,
}: {
  q: QueueState;
  counts: Record<string, number>;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-line px-3 py-2">
      <div className="-mx-1 max-w-full overflow-x-auto px-1">
        <div
          role="radiogroup"
          aria-label="Show"
          className="flex w-max rounded-ctl border border-line-strong p-0.5"
        >
          {FILTERS.map((f) => {
            const on = q.filter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={disabled}
                onClick={() => setQueue({ filter: f.value })}
                className={cn(
                  "flex h-7 items-center gap-1.5 whitespace-nowrap rounded-ctl px-2.5 text-data font-medium",
                  on
                    ? "bg-accent text-white"
                    : "text-ink-2 hover:bg-sunken hover:text-ink",
                )}
              >
                {f.label}
                <span
                  className={cn(
                    "tabular-nums",
                    on ? "text-white/80" : "text-ink-3",
                  )}
                >
                  {disabled ? "" : counts[f.value]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <label className="ml-auto flex h-8 w-full items-center gap-2 rounded-ctl border border-line-strong bg-panel px-2.5 focus-within:border-accent focus-within:outline-2 focus-within:outline-accent/25 sm:w-72">
        <Search aria-hidden className="h-4 w-4 shrink-0 text-ink-3" />
        <span className="sr-only">Search applications</span>
        <input
          type="search"
          value={q.search}
          onChange={(e) => setQueue({ search: e.target.value })}
          placeholder="Search name, reference or loan type"
          className="min-w-0 flex-1 bg-transparent text-data text-ink placeholder:text-ink-3 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {q.search && (
          <IconButton
            label="Clear the search"
            onClick={() => setQueue({ search: "" })}
            className="-mr-1.5 h-6 w-6"
          >
            <X className="h-3.5 w-3.5" />
          </IconButton>
        )}
      </label>
    </div>
  );
}

function Table({ rows, q }: { rows: Application[]; q: QueueState }) {
  const body = useRef<HTMLTableSectionElement>(null);

  // Up/Down move between rows; Enter opens the focused one (it's a link).
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const links = [
      ...(body.current?.querySelectorAll<HTMLAnchorElement>("a[data-row]") ??
        []),
    ];
    const i = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    e.preventDefault();
    links[
      Math.max(
        0,
        Math.min(links.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)),
      )
    ]?.focus();
  };

  return (
    <>
      <PhoneList rows={rows} />
      <div className="hidden md:block">
        {/* Tablet: the reference moves under the name, so every column (Needs attention too) fits. */}
        <table className="w-full table-fixed text-data">
          <caption className="sr-only">
            Loan applications, {label(q.filter)}. Use Up and Down to move
            between rows, Enter to open one.
          </caption>
          <colgroup>
            {/* Tablet widths without the reference column (it sits under the name), then desktop widths. */}
            <col className="w-[22%] lg:w-[18%]" />
            <col className="hidden lg:table-column lg:w-[10%]" />
            <col className="w-[19%] lg:w-[21%]" />
            <col className="w-[14%] lg:w-[11%]" />
            <col className="w-[19%] lg:w-[18%]" />
            <col className="w-[13%] lg:w-[13%]" />
            <col className="w-[13%] lg:w-[9%]" />
          </colgroup>
          <thead className="border-b border-line bg-page text-left text-xs text-ink-2">
            <tr>
              <SortHeader col={COLUMNS[0]} q={q} />
              <SortHeader
                col={COLUMNS[1]}
                q={q}
                className="hidden lg:table-cell"
              />
              <SortHeader col={COLUMNS[2]} q={q} />
              <SortHeader col={COLUMNS[3]} q={q} />
              <th
                scope="col"
                className="whitespace-nowrap px-3 py-2 align-bottom font-semibold leading-5"
              >
                Status
              </th>
              <SortHeader col={COLUMNS[4]} q={q} />
              <SortHeader col={COLUMNS[5]} q={q} />
            </tr>
          </thead>
          <tbody
            ref={body}
            onKeyDown={onKeyDown}
            className="divide-y divide-line"
          >
            {rows.map((a) => (
              <Row key={a.id} app={a} />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Phones: one stacked block per application, the whole block a link. */
function PhoneList({ rows }: { rows: Application[] }) {
  return (
    <ul className="divide-y divide-line md:hidden">
      {rows.map((a) => {
        const s = status(a);
        const need = attention(a);
        return (
          <li key={a.id}>
            <Link
              href={routes.application(a.id)}
              className="block space-y-1 px-3 py-2.5 text-data hover:bg-sunken focus-visible:bg-accent-soft"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-ink [overflow-wrap:anywhere]">
                  {a.applicant_name || "Unnamed applicant"}
                </span>
                <span className="shrink-0 whitespace-nowrap tabular-nums text-ink">
                  {a.loan ? (
                    nu(a.loan.amount)
                  ) : (
                    <span className="text-ink-3">Not entered</span>
                  )}
                </span>
              </span>
              <span className="block text-xs text-ink-3">
                <span className="whitespace-nowrap tabular-nums">
                  {a.reference || "No reference"}
                </span>
                , {a.product.name}
              </span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Badge tone={s.tone}>{s.label}</Badge>
                <span className="text-xs text-ink-2">
                  {need.total > 0 ? need.parts.join(", ") : s.detail}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function SortHeader({
  col,
  q,
  className,
}: {
  col: (typeof COLUMNS)[number];
  q: QueueState;
  className?: string;
}) {
  const active = q.sort.key === col.key;
  const dir = active ? q.sort.dir : undefined;
  const Arrow = dir === "desc" ? ArrowDown : ArrowUp;
  return (
    <th
      scope="col"
      aria-sort={
        dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"
      }
      className={cn(
        "whitespace-nowrap px-3 py-2 align-bottom font-semibold leading-5",
        col.align === "right" && "text-right",
        className,
      )}
    >
      <button
        type="button"
        onClick={() =>
          setQueue({
            sort: {
              key: col.key,
              dir: active && q.sort.dir === "asc" ? "desc" : "asc",
            },
          })
        }
        className={cn(
          "flex w-full items-center gap-1 rounded-ctl leading-5 hover:text-ink",
          col.align === "right" && "flex-row-reverse justify-start",
          active && "text-ink",
        )}
      >
        {col.label}
        <Arrow
          aria-hidden
          className={cn("h-3 w-3", active ? "opacity-100" : "opacity-0")}
        />
      </button>
    </th>
  );
}

function Row({ app: a }: { app: Application }) {
  const s = status(a);
  const need = attention(a);
  const name = a.applicant_name || "Unnamed applicant";
  return (
    <tr className="group relative hover:bg-sunken/70 has-[a:focus-visible]:bg-accent-soft/60">
      <td className="px-3 py-1.5 align-top">
        {/* The link covers the whole row, so the row is one target for mouse and keyboard. */}
        <Link
          href={routes.application(a.id)}
          data-row
          aria-label={`${name}, ${a.reference ?? "no reference"}, ${a.product.name}. ${s.label}: ${s.detail}.`}
          className="font-medium text-ink outline-none after:absolute after:inset-0 group-hover:text-accent [overflow-wrap:anywhere]"
        >
          {name}
        </Link>
        <span className="block text-xs whitespace-nowrap tabular-nums text-ink-3 lg:hidden">
          {a.reference || "No reference"}
        </span>
      </td>
      <td className="hidden px-3 py-1.5 align-top whitespace-nowrap tabular-nums text-ink-2 lg:table-cell">
        {a.reference || "–"}
      </td>
      <td className="px-3 py-1.5 align-top text-ink-2">
        <span className="block">{a.product.name}</span>
        <span className="block text-xs text-ink-3">
          {a.product.category === "business" ? "Business" : "Personal"}
        </span>
      </td>
      <td className="px-3 py-1.5 text-right align-top whitespace-nowrap tabular-nums">
        {a.loan ? (
          <span className="text-ink">{nu(a.loan.amount)}</span>
        ) : (
          <span className="text-ink-3">Not entered</span>
        )}
      </td>
      <td className="px-3 py-1.5 align-top">
        <Badge tone={s.tone}>{s.label}</Badge>
        <span className="mt-0.5 block text-xs text-ink-3">{s.detail}</span>
      </td>
      <td className="px-3 py-1.5 text-right align-top">
        {need.total > 0 ? (
          <span className="text-ink">{need.parts.join(", ")}</span>
        ) : (
          <span className="text-ink-3">None</span>
        )}
      </td>
      <td className="px-3 py-1.5 text-right align-top whitespace-nowrap tabular-nums text-ink-2">
        {formatDate(a.created_at)}
      </td>
    </tr>
  );
}

function Pager({
  total,
  page,
  pages,
  pageSize,
}: {
  total: number;
  page: number;
  pages: number;
  pageSize: number;
}) {
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-3 py-2 text-data text-ink-2">
      <label className="flex items-center gap-2">
        Rows per page
        <select
          value={pageSize}
          onChange={(e) => setQueue({ pageSize: Number(e.target.value) })}
          className="h-7 rounded-ctl border border-line-strong bg-panel px-1.5 text-data text-ink focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
        >
          {[10, 25, 50].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <span aria-live="polite" className="tabular-nums">
        {from}–{to} of {total}
      </span>
      <div className="flex">
        <IconButton
          label="Previous page"
          disabled={page <= 1}
          onClick={() => setQueue({ page: page - 1 })}
        >
          <ChevronLeft className="h-4 w-4" />
        </IconButton>
        <IconButton
          label="Next page"
          disabled={page >= pages}
          onClick={() => setQueue({ page: page + 1 })}
        >
          <ChevronRight className="h-4 w-4" />
        </IconButton>
      </div>
    </div>
  );
}

function Empty({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="space-y-2 px-4 py-12 text-center">
      <p className="text-body font-medium text-ink">{title}</p>
      <p className="mx-auto max-w-md text-data text-ink-2">{body}</p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

/** The queue while the server is still fetching it: heading, filters bar and placeholder rows. */
export function QueueSkeleton() {
  return (
    <div className="space-y-3">
      <h1 className="text-heading font-semibold text-ink">Applications</h1>
      <section aria-label="Application queue" className="rounded-panel border border-line bg-panel">
        <div className="h-12 border-b border-line" />
        <LoadingRows />
      </section>
    </div>
  );
}

function LoadingRows() {
  return (
    <div
      role="status"
      aria-label="Loading applications"
      className="divide-y divide-line"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          className="grid grid-cols-[18%_10%_21%_11%_18%_13%_9%] gap-3 px-3 py-3"
        >
          {Array.from({ length: 7 }, (_, j) => (
            <div key={j} className="h-3.5 rounded-ctl bg-sunken" />
          ))}
        </div>
      ))}
    </div>
  );
}
