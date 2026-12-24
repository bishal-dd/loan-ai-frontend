import { useMutation, useQueryClient } from "@tanstack/react-query";
import { uploadDocument } from "@/src/features/applications/api/applications";
import { applicationKeys } from "@/src/features/applications/hooks/applicationKeys";
import { checkFile } from "@/src/features/applications/hooks/useUploadDocuments";

/** Upload a new copy of a document that couldn't be read, for the same checklist item. Returns the new document. */
export function useUploadBetterCopy(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ requirement, file }: { requirement: string; file: File }) => {
      checkFile(file);
      return uploadDocument(applicationId, requirement, file);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: applicationKeys.all }),
  });
}
