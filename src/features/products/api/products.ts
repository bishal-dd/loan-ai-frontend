import { api } from "@/src/lib/api-client";
import type { Product } from "../types/product";

// GET /products
export const getProducts = () => api<Product[]>("/products");
