import { useQuery } from "@tanstack/react-query";
import { getAudit } from "../api/applications";
import { applicationKeys } from "./applicationKeys";

/** The audit trail, loaded only once the officer opens it. Every write invalidates it. */
export function useAudit(applicationId: string, enabled: boolean) {
  return useQuery({
    queryKey: applicationKeys.audit(applicationId),
    queryFn: () => getAudit(applicationId),
    enabled,
  });
}
