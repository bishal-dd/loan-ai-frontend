import { isServer, QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api-client";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Data fetched on the server is shown as is for a few seconds instead of being fetched again at once.
        // After that, it is re-checked whenever a screen is shown again or the tab regains focus, and every
        // action refreshes what it changed: a loan officer must never act on an out-of-date status.
        staleTime: 5_000,
        // On the server don't retry: a backend that is down would only delay the page. In the browser, don't
        // retry "not found" or "not allowed"; do retry a backend that is restarting.
        retry: (count, error) =>
          !isServer && !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

/** The server makes a fresh client per request (no data shared between users); the browser keeps one. */
export function getQueryClient() {
  if (isServer) return makeQueryClient();
  return (browserQueryClient ??= makeQueryClient());
}
