import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applicationKeys } from "@/src/features/applications/hooks/applicationKeys";
import type { LoanRequestIn } from "@/src/features/applications/types/application";
import { setLoan } from "../api/repayment";

export function useSetLoan(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LoanRequestIn) => setLoan(applicationId, body),
    onSuccess: (app) => {
      queryClient.setQueryData(applicationKeys.detail(applicationId), app);
      queryClient.invalidateQueries({ queryKey: applicationKeys.all });
    },
  });
}
