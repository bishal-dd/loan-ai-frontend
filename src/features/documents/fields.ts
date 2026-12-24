// How the review screen groups, formats, masks and labels extracted fields. Pure functions, no React.
import { formatNu } from "@/src/lib/format";
import { AMOUNT_FIELDS, FIELD_LABELS, type DocType, type Field, type Flag } from "./types/document";

/** Fields in the order a person reads the document, grouped under plain headings. */
const SECTIONS: Partial<Record<DocType, [string, string[]][]>> = {
  cid_card: [["Person", ["cid_no", "full_name", "dob", "dzongkhag"]]],
  payslip: [
    ["Employee", ["full_name", "cid_no"]],
    ["Employer", ["employer", "designation"]],
    ["Pay", ["month", "gross_salary", "total_deductions", "net_salary"]],
  ],
  salary_certificate: [
    ["Employee", ["full_name", "cid_no"]],
    ["Employment", ["employer", "designation"]],
    ["Pay", ["gross_salary", "net_salary"]],
  ],
  trade_licence: [
    ["Licence", ["licence_no", "business_name", "business_activity", "expiry_date"]],
    ["Licence holder", ["full_name", "cid_no"]],
  ],
  lagthram: [
    ["Owner", ["full_name", "cid_no"]],
    ["Land", ["thram_no", "plot_no", "area"]],
    ["Location", ["village", "gewog", "dzongkhag"]],
  ],
  bank_statement: [
    ["Account", ["full_name", "account_no", "bank_name"]],
    ["Period", ["period_from", "period_to"]],
    ["Totals", ["total_credits", "closing_balance"]],
  ],
};

/** Name the account holder / owner in the words of the document. */
const LABEL_BY_TYPE: Partial<Record<DocType, Record<string, string>>> = {
  trade_licence: { full_name: "Holder's name", cid_no: "Holder's CID number" },
  lagthram: { full_name: "Owner's name", cid_no: "Owner's CID number" },
  bank_statement: { full_name: "Account holder" },
};

export type Section = { title: string; fields: Field[] };

export function sectionsFor(docType: DocType, fields: Field[]): Section[] {
  const byName = new Map(fields.map((f) => [f.name, f]));
  const out: Section[] = [];
  for (const [title, names] of SECTIONS[docType] ?? []) {
    const list = names.flatMap((n) => {
      const f = byName.get(n);
      if (!f) return [];
      byName.delete(n);
      return [f];
    });
    if (list.length) out.push({ title, fields: list });
  }
  if (byName.size) out.push({ title: out.length ? "Other details" : "Details", fields: [...byName.values()] });
  return out;
}

/** Required fields, mirrored from REQUIRED in the backend's app/pipeline/validate.py. */
const REQUIRED: Partial<Record<DocType, string[]>> = {
  cid_card: ["cid_no", "full_name", "dob"],
  payslip: ["full_name", "cid_no", "gross_salary", "net_salary", "month"],
  salary_certificate: ["full_name", "cid_no", "gross_salary", "net_salary"],
  trade_licence: ["licence_no", "full_name", "expiry_date"],
  lagthram: ["thram_no", "full_name", "plot_no"],
  bank_statement: ["full_name", "account_no", "period_from", "period_to", "total_credits"],
};
export const isRequired = (docType: DocType, name: string) => REQUIRED[docType]?.includes(name) ?? false;

export const fieldLabel = (docType: DocType, name: string) =>
  LABEL_BY_TYPE[docType]?.[name] ?? FIELD_LABELS[name] ?? name.replaceAll("_", " ");

/** ID and account numbers are hidden until the officer chooses to show them. */
export const MASKED = new Set(["cid_no", "account_no"]);
export const mask = (v: string) => (v.length <= 4 ? "••••" : "•".repeat(v.length - 4) + v.slice(-4));

const DATE_FIELDS = new Set(["dob", "expiry_date", "period_from", "period_to"]);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const isAmount = (name: string) => AMOUNT_FIELDS.has(name);

/** The stored (normalised) value, written for people: "Nu. 56,000", "9 Jul 1991", "Nov 2026". */
export function displayValue(name: string, value: string | null | undefined): string {
  if (!value) return "";
  if (isAmount(name)) return formatNu(value) ?? value;
  if (DATE_FIELDS.has(name)) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (m) return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
  }
  if (name === "month") {
    const m = /^(\d{4})-(\d{2})$/.exec(value);
    if (m) return `${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
  }
  return value;
}

/** What to say when the backend can't understand what was typed (a 422): what to enter instead. */
export function invalidInputMessage(name: string, label: string): string {
  if (isAmount(name)) return "Enter a number, e.g. 56000";
  if (DATE_FIELDS.has(name)) return "Enter a date, e.g. 09/07/1991";
  if (name === "month") return "Enter a month, e.g. Nov 2026";
  if (name === "cid_no") return "Enter the 11-digit CID number";
  return `Enter the ${label.toLowerCase()} as it appears on the document`;
}

/** What to type when editing; the backend understands these and more (it normalises what it gets). */
export function inputHint(name: string): string | null {
  if (isAmount(name)) return "Whole ngultrum, e.g. 56000 or 56,000";
  if (DATE_FIELDS.has(name)) return "e.g. 09/07/1991 or 1991-07-09";
  if (name === "month") return "e.g. Nov 2026 or 2026-11";
  if (name === "cid_no") return "11 digits";
  return null;
}

/**
 * A field's state, from data the backend returns. Nothing here says "confirmed": only a whole document is
 * approved, and only once the backend has saved it.
 *  - missing:    no value
 *  - calculated: not read straight from the model's answer but calculated or replaced from the page text
 *                (backend `calculation` says why); the backend also raises a red flag until someone checks it
 *  - checking:   an open backend flag on this field (a validation rule failed: see app/pipeline/validate.py)
 *  - edited:     a reviewer changed the value (backend `corrected`)
 *  - extracted:  read by the model, not yet approved
 */
export type FieldState = "missing" | "calculated" | "checking" | "edited" | "extracted";

export function fieldState(field: Field, openFlags: Flag[]): FieldState {
  if (!field.final_value) return "missing";
  if (field.calculation && !field.corrected) return "calculated";
  if (openFlags.some((f) => f.severity === "error")) return "checking";
  if (field.corrected) return "edited"; // a yellow note (e.g. the payslip's age) doesn't hide an edit
  if (openFlags.length) return "checking";
  return "extracted";
}

/** Only mention how the page printed it when that really differs, not just in formatting ("1,12,500" vs "112500"). */
export const differs = (a: string | null | undefined, b: string | null | undefined) =>
  simplify(a) !== simplify(b);
const simplify = (s: string | null | undefined) =>
  (s ?? "")
    .replace(/\.0+$/, "")
    .replace(/[^0-9a-z]/gi, "")
    .toLowerCase();
