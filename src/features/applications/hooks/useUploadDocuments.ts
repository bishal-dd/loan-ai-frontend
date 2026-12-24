import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/src/lib/api-client";
import { ALLOWED_EXTENSIONS, MAX_UPLOAD_BYTES } from "@/src/features/documents/types/document";
import { uploadDocument } from "../api/applications";
import { applicationKeys } from "./applicationKeys";

/** Type and size limits, checked before uploading so the officer hears at once. Throws ApiError. */
export function checkFile(file: File) {
  const ext = "." + (file.name.split(".").pop() ?? "").toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new ApiError(415, `${file.name} isn't an image. Upload a photo or scan (JPG or PNG).`);
  }
  if (file.size > MAX_UPLOAD_BYTES) throw new ApiError(413, `${file.name} is larger than 20 MB.`);
}

/** Upload one or more files for one checklist item. Checks type and size first, so the officer hears at once. */
export function useUploadDocuments(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ requirement, files }: { requirement: string; files: File[] }) => {
      for (const file of files) {
        checkFile(file);
        await uploadDocument(applicationId, requirement, file);
      }
    },
    // Also after a failure part-way through: some files may already be uploaded.
    onSettled: () => queryClient.invalidateQueries({ queryKey: applicationKeys.all }),
  });
}
