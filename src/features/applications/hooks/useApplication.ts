import { useQuery } from "@tanstack/react-query";
import { applicationQueries } from "./applicationQueries";

/** One application, polled while the model is reading. `id` is undefined until it is known. */
export function useApplication(id: string | undefined) {
  return useQuery({ ...applicationQueries.detail(id ?? ""), enabled: !!id });
}
