/** Query keys for documents. `all(id)` covers both the full document and its fields-only copy. */
export const documentKeys = {
  all: (id: string) => ["documents", id] as const,
  detail: (id: string) => ["documents", id, "full"] as const,
  fields: (id: string) => ["documents", id, "fields"] as const,
};
