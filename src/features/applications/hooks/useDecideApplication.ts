import { useMutation, useQueryClient } from "@tanstack/react-query";
import { decideApplication } from "../api/applications";
import { applicationKeys } from "./applicationKeys";

/** Reject or return an application, with the officer's reason. */
export function useDecideApplication(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ decision, reason }: { decision: "reject" | "return"; reason: string }) =>
      decideApplication(id, decision, reason),
    onSuccess: (app) => queryClient.setQueryData(applicationKeys.detail(id), app),
    onSettled: () => queryClient.invalidateQueries({ queryKey: applicationKeys.all }),
  });
}
