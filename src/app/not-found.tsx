import { StatusPage } from "@/src/components/ui";

export const metadata = { title: "Page not found · Loan document review" };

export default function NotFound() {
  return (
    <StatusPage
      kind="missing"
      title="Page not found"
      message="This address doesn't lead to a page in the app. The link may be wrong or out of date."
    />
  );
}
