import { useSyncExternalStore } from "react";

export type Filter = "action" | "waiting" | "approved" | "returned" | "rejected" | "all";
export type SortKey = "applicant" | "reference" | "product" | "amount" | "attention" | "received";
export type QueueState = {
  filter: Filter;
  search: string;
  sort: { key: SortKey; dir: "asc" | "desc" };
  page: number;
  pageSize: number;
};

/** Applications needing action, oldest first: the order a desk works through them. */
const DEFAULT: QueueState = { filter: "action", search: "", sort: { key: "received", dir: "asc" }, page: 1, pageSize: 25 };

/*
  The queue's search, filter, sort and page live in memory for this browser tab, so they are still there when the
  officer opens an application and comes back. Not in the URL or browser storage: the search box can hold a
  customer's name or CID number. A full reload starts from the default again.
*/
let state = DEFAULT;
const listeners = new Set<() => void>();

export function setQueue(patch: Partial<QueueState>) {
  // Any change other than moving between pages goes back to page 1.
  state = { ...state, ...patch, page: patch.page ?? (Object.keys(patch).length ? 1 : state.page) };
  listeners.forEach((fn) => fn());
}

export const resetQueueSearch = () => setQueue({ search: "", filter: "all" });

export function useQueueState(): QueueState {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
    () => DEFAULT,
  );
}
