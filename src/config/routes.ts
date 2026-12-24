/** Every app route in one place, so links and redirects never drift apart. */
export const routes = {
  home: "/",
  application: (id: string) => `/applications/${id}`,
  document: (id: string) => `/documents/${id}`,
} as const;
