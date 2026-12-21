"use client";

import { useSyncExternalStore } from "react";
import { USER_KEY } from "@/lib/api";

// localStorage as a tiny store, so React reads it safely (empty on the server, real value in the browser).
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getSnapshot = () => localStorage.getItem(USER_KEY) ?? "";
const getServerSnapshot = () => "";

/** Who is reviewing. Stored in the browser and sent as X-User. Temporary until logins (Phase 4). */
export function UserBox() {
  const user = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <label className="flex items-center gap-2 text-sm text-zinc-300">
      Reviewer
      <input
        value={user}
        onChange={(e) => {
          localStorage.setItem(USER_KEY, e.target.value);
          listeners.forEach((fn) => fn());
        }}
        placeholder="e.g. pema.officer"
        className={`w-40 rounded border bg-zinc-800 px-2 py-1 text-white placeholder:text-zinc-500 ${
          user ? "border-zinc-600" : "border-amber-400"
        }`}
      />
    </label>
  );
}
