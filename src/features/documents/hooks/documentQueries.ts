import { queryOptions } from "@tanstack/react-query";
import { getDocument } from "../api/documents";
import { IN_PROGRESS } from "../types/document";
import { documentKeys } from "./documentKeys";

const POLL_MS = 1500;

/** Shared by the hooks (browser) and the route page (server prefetch). */
export const documentQueries = {
  /** One document with its page text, polled while the model is reading it (after upload or "Read again"). */
  detail: (id: string) =>
    queryOptions({
      queryKey: documentKeys.detail(id),
      queryFn: () => getDocument(id),
      refetchInterval: (query) => (query.state.data && IN_PROGRESS.has(query.state.data.status) ? POLL_MS : false),
    }),
};
