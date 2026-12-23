import { useQueryClient } from "@tanstack/react-query";
import { applicationKeys } from "@/src/features/applications/hooks/applicationKeys";
import type { DocumentOut } from "../types/document";
import { documentKeys } from "./documentKeys";

/**
 * After any change to a document: show the server's copy straight away, and refresh its application
 * (status, cross-document checks, rating) and the audit trail.
 */
export function useDocumentChanged() {
  const queryClient = useQueryClient();
  return (doc: DocumentOut) => {
    queryClient.setQueryData(documentKeys.detail(doc.id), doc);
    queryClient.invalidateQueries({ queryKey: documentKeys.fields(doc.id) });
    queryClient.invalidateQueries({ queryKey: applicationKeys.all });
  };
}
