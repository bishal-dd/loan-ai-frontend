import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applicationKeys } from "@/src/features/applications/hooks/applicationKeys";
import { summariseRating } from "../api/repayment";

/** DeepSeek's plain-language explanation of the score. A failure is saved by the backend and shown. */
export function useSummariseRating(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => summariseRating(applicationId),
    onSuccess: (app) => queryClient.setQueryData(applicationKeys.detail(applicationId), app),
    onSettled: () => queryClient.invalidateQueries({ queryKey: applicationKeys.all }),
  });
}
