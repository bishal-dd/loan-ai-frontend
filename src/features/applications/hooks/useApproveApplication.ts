import { useMutation, useQueryClient } from "@tanstack/react-query";
import { approveApplication } from "../api/applications";
import type { ApproveApplicationInput } from "../types/application";
import { applicationKeys } from "./applicationKeys";

export function useApproveApplication(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ApproveApplicationInput) => approveApplication(id, body),
    onSuccess: (app) => queryClient.setQueryData(applicationKeys.detail(id), app),
    onSettled: () => queryClient.invalidateQueries({ queryKey: applicationKeys.all }),
  });
}
