/** "105000" → "Nu. 1,05,000" (Bhutanese lakh grouping). Null for anything that isn't a whole number. */
export function formatNu(value: string | null | undefined) {
  if (!value || !/^\d+$/.test(value)) return null;
  return "Nu.\u00a0" + Number(value).toLocaleString("en-IN");
}

/** 1500000 → "Nu. 15,00,000"; null/undefined → "–" */
export function nu(n: number | null | undefined) {
  return n == null ? "–" : `Nu.\u00a0${Math.round(n).toLocaleString("en-IN")}`;
}


/** "25,00,000" / "Nu. 2500000" → 2500000 */
export const parseAmount = (s: string) => Number(s.replace(/[^0-9.]/g, ""));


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

/** Keep "Nu. 41,946" on one line inside sentences that come from the backend (a non-breaking space after "Nu."). */
export const keepAmounts = (text: string) => text.replace(/Nu\. (?=\d)/g, "Nu.\u00a0");

/** Mask 11-digit CID numbers inside a sentence from the backend: "(CID 10404001127)" → "(CID •••••••1127)". */
export const maskIds = (text: string) => text.replace(/\b\d{11}\b/g, (m) => "•".repeat(7) + m.slice(-4));

/** A backend sentence made safe to show: CIDs masked, amounts kept on one line. */
export const tidy = (text: string) => keepAmounts(maskIds(text));
