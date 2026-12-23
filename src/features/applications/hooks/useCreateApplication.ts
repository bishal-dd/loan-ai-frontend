import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createApplication } from "../api/applications";
import type { CreateApplicationInput } from "../types/application";
import { applicationKeys } from "./applicationKeys";

export function useCreateApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateApplicationInput) => createApplication(data),
    onSuccess: (app) => {
      queryClient.setQueryData(applicationKeys.detail(app.id), app);
      queryClient.invalidateQueries({ queryKey: applicationKeys.all });
    },
  });
}
