import { dehydrate, HydrationBoundary, type QueryClient } from "@tanstack/react-query";
import { connection } from "next/server";
import { getQueryClient } from "./query-client";

/**
 * Server side: run `load` (prefetchQuery / fetchQuery calls), then hand the results to the browser's
 * TanStack Query cache, so the page arrives with its data instead of showing "Loading…".
 * A failed fetch isn't passed on: the browser then fetches again and shows the error itself.
 */
export async function Prefetch({
  load,
  children,
}: {
  load: (queryClient: QueryClient) => Promise<unknown>;
  children: React.ReactNode;
}) {
  // Live data: always fetched for the request, never prerendered at build time.
  await connection();
  const queryClient = getQueryClient();
  try {
    await load(queryClient);
  } catch {
    /* the browser will retry and show the error */
  }
  return <HydrationBoundary state={dehydrate(queryClient)}>{children}</HydrationBoundary>;
}
