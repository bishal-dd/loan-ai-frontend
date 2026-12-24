import { queryOptions } from "@tanstack/react-query";
import { getProducts } from "../api/products";

/** The catalogue only changes when the backend's config file does: fetch it once. */
export const productQueries = {
  list: () => queryOptions({ queryKey: ["products"] as const, queryFn: getProducts, staleTime: Infinity }),
};
