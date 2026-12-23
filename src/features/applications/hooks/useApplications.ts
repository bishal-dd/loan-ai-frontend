import { useQuery } from "@tanstack/react-query";
import { applicationQueries } from "./applicationQueries";

export function useApplications() {
  const { data, isPending, error, refetch } = useQuery(applicationQueries.list());
  return { applications: data ?? [], isPending, error, refetch };
}
