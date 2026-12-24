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
    <label
      className="flex items-center gap-2 text-data"
      title="Not a login: anyone can type any name here. Real logins are needed before a bank uses this."
    >
      <span className="hidden text-ink-2 md:inline">Reviewer</span>
      <span className="sr-only md:hidden">Reviewer name</span>
      <input
        value={user}
        onChange={(e) => {
          localStorage.setItem(USER_KEY, e.target.value);
          listeners.forEach((fn) => fn());
        }}
        placeholder="Type your name"
        className={cn(
          "l-input w-28 font-medium placeholder:font-normal sm:w-44",
          !user && "border-caution-line bg-caution-soft placeholder:text-caution",
        )}
      />
      <span
        aria-hidden
        className={cn(
          "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
          user ? "bg-accent-soft text-accent" : "bg-sunken text-ink-3",
        )}
      >
        {initials || "?"}
      </span>
    </label>
  );
}
