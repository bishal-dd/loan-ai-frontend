"use client";

import { useEffect, useRef } from "react";

/**
 * Run `fn` each time this screen comes back into view, but not on its first render.
 *
 * With `cacheComponents`, Next.js keeps recently visited pages alive but hidden (React <Activity>),
 * so going back to a page shows it exactly as it was: an application approved on the review page
 * would still look "to check". React re-runs effects when a hidden page is shown again, so this
 * effect is where we reload the data. Also reloads when the browser tab regains focus.
 */
export function useOnShow(fn: () => void) {
  const latest = useRef(fn);
  const shown = useRef(false);

  useEffect(() => {
    latest.current = fn;
  });

  useEffect(() => {
    if (shown.current) latest.current();
    shown.current = true;

    const onVisible = () => document.visibilityState === "visible" && latest.current();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
}
