// Repayment risk words and bar colours, shared by the repayment card and the decision panel.
export const RISK = {
  low: { label: "Low risk", short: "Low", bar: "bg-pos" },
  medium: { label: "Medium risk", short: "Medium", bar: "bg-caution" },
  high: { label: "High risk", short: "High", bar: "bg-neg" },
} as const;
