/** Query keys for applications. Invalidating `all` refreshes the list, every detail and every audit trail. */
export const applicationKeys = {
  all: ["applications"] as const,
  detail: (id: string) => ["applications", id] as const,
  audit: (id: string) => ["applications", id, "audit"] as const,
};
