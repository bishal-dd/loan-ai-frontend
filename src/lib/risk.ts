// Repayment risk styles, shared by the list (server-rendered) and the application page.
export const RISK = {
  low: { label: "Low risk", short: "Low", pill: "bg-ok-soft text-ok ring-ok-line", bar: "bg-ok" },
  medium: { label: "Medium risk", short: "Medium", pill: "bg-warn-soft text-warn ring-warn-line", bar: "bg-warn" },
  high: { label: "High risk", short: "High", pill: "bg-bad-soft text-bad ring-bad-line", bar: "bg-bad" },
} as const;
