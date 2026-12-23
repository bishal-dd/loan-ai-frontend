import { useQueries } from "@tanstack/react-query";
import { getDocument } from "../api/documents";
import { documentKeys } from "./documentKeys";

/** Several documents at once, without their (large) page text: for the "Applicant at a glance" summary. */
export function useDocumentsFields(ids: string[]) {
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: documentKeys.fields(id),
      queryFn: () => getDocument(id, false),
    })),
    combine: (results) => results.flatMap((r) => (r.data ? [r.data] : [])),
  });
}
