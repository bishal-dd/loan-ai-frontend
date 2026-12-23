import { useMutation } from "@tanstack/react-query";
import {
  approveDocument,
  correctField,
  rejectDocument,
  reopenDocument,
  resolveFlag,
} from "../api/documents";
import { useDocumentChanged } from "./documentCache";

/** Everything an officer can do to one document. Each call returns the updated document. */
export function useReviewDocument(id: string) {
  const onSuccess = useDocumentChanged();
  const correct = useMutation({
    mutationFn: ({ name, value }: { name: string; value: string | null }) => correctField(id, name, value),
    onSuccess,
  });
  const resolve = useMutation({
    mutationFn: ({ flagId, note }: { flagId: number; note?: string }) => resolveFlag(id, flagId, note),
    onSuccess,
  });
  const approve = useMutation({ mutationFn: (note?: string) => approveDocument(id, note), onSuccess });
  const reject = useMutation({ mutationFn: (note: string) => rejectDocument(id, note), onSuccess });
  const reopen = useMutation({ mutationFn: () => reopenDocument(id), onSuccess });
  return { correct, resolve, approve, reject, reopen };
}
