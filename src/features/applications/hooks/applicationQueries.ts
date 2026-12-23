import { queryOptions } from "@tanstack/react-query";
import { IN_PROGRESS } from "@/src/features/documents/types/document";
import { getApplication, getApplications } from "../api/applications";
import { applicationKeys } from "./applicationKeys";

const POLL_MS = 1500;

/** Shared by the hooks (browser) and the route pages (server prefetch), so both use the same key and fetch. */
export const applicationQueries = {
  list: () => queryOptions({ queryKey: applicationKeys.all, queryFn: getApplications }),
  /**
   * One application. While the model is still reading any of its documents (≈5–15 s each with the real model)
   * it is polled, which also refreshes the cross-document checks as each document finishes.
   */
  detail: (id: string) =>
    queryOptions({
      queryKey: applicationKeys.detail(id),
      queryFn: () => getApplication(id),
      refetchInterval: (query) =>
        query.state.data?.documents.some((d) => IN_PROGRESS.has(d.status)) ? POLL_MS : false,
    }),
};
