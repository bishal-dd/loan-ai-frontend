import { useQuery } from "@tanstack/react-query";
import { productQueries } from "./productQueries";

export const useProducts = () => useQuery(productQueries.list());
