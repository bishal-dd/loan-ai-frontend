"use client";

import { useSyncExternalStore } from "react";
import { USER_KEY } from "@/src/lib/api-client";
import { cn } from "@/src/lib/cn";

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
  const initials = user
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <label className="flex items-center gap-2.5 text-sm">
      <span className="hidden text-text-3 md:inline">Signed in as</span>
      <span className="sr-only md:hidden">Reviewer name</span>
      <input
        value={user}
        onChange={(e) => {
          localStorage.setItem(USER_KEY, e.target.value);
          listeners.forEach((fn) => fn());
        }}
        placeholder="Type your name"
        className={cn(
          "w-32 rounded-lg border px-3 py-1.5 font-medium text-text placeholder:font-normal focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 sm:w-44",
          user ? "border-border bg-surface" : "border-warn-line bg-warn-soft placeholder:text-warn",
        )}
      />
      <span
        aria-hidden
        className={cn(
          "grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-semibold",
          user ? "bg-primary-soft text-primary" : "bg-subtle text-text-3",
        )}
      >
        {initials || "?"}
      </span>
    </label>
  );
}
