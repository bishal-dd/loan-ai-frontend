/** Every app route in one place, so links and redirects never drift apart. */
export const routes = {
  home: "/",
  applications: (status?: string, q?: string) => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (q) params.set("q", q);
    const query = params.toString();
    return query ? `/?${query}` : "/";
  },
  application: (id: string) => `/applications/${id}`,
  document: (id: string) => `/documents/${id}`,
} as const;
