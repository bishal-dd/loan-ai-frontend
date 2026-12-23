import { useMutation } from "@tanstack/react-query";
import { reprocessDocument } from "../api/documents";
import { useDocumentChanged } from "./documentCache";

/** Ask the model to read a document again (any document: it's used from the application page too). */
export function useReprocessDocument() {
  const onSuccess = useDocumentChanged();
  return useMutation({ mutationFn: (id: string) => reprocessDocument(id), onSuccess });
}
