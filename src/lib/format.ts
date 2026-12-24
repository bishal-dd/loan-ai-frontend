/** "105000" → "Nu. 1,05,000" (Bhutanese lakh grouping). Null for anything that isn't a whole number. */
export function formatNu(value: string | null | undefined) {
  if (!value || !/^\d+$/.test(value)) return null;
  return "Nu. " + Number(value).toLocaleString("en-IN");
}

/** 1500000 → "Nu. 15,00,000"; null/undefined → "–" */
export function nu(n: number | null | undefined) {
  return n == null ? "–" : `Nu. ${Math.round(n).toLocaleString("en-IN")}`;
}

/** Big totals: 4250000 → "Nu. 42.5 lakh", 23000000 → "Nu. 2.3 crore" */
export function nuShort(n: number) {
  if (n >= 1e7) return `Nu. ${+(n / 1e7).toFixed(2)} crore`;
  if (n >= 1e5) return `Nu. ${+(n / 1e5).toFixed(1)} lakh`;
  return nu(n);
}

/** "25,00,000" / "Nu. 2500000" → 2500000 */
export const parseAmount = (s: string) => Number(s.replace(/[^0-9.]/g, ""));

/** "23 Dec, 10:14" */
export function formatTime(iso: string | null | undefined) {
  return iso
    ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "";
}

/** "23 Dec 2026" */
export function formatDate(iso: string | null | undefined) {
  return iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
}

/** "Salary certificate" → "salary certificate", but keep "CID card". */
export const lowerFirst = (s: string) => s.replace(/^[A-Z][a-z]/, (c) => c.toLowerCase());

/** "24 Dec 2026, 11:01" */
export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${formatDate(iso)}, ${time}`;
}
