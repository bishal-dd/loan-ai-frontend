import { useQuery } from "@tanstack/react-query";
import { documentQueries } from "./documentQueries";

export function useDocument(id: string | undefined) {
  return useQuery({ ...documentQueries.detail(id ?? ""), enabled: !!id });
}
