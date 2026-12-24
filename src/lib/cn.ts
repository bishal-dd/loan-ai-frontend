import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the ledger type sizes (globals.css --text-*), so `text-data` isn't taken for a colour
// and dropped when a `text-ink` follows it.
const twMerge = extendTailwindMerge({
  extend: { classGroups: { "font-size": [{ text: ["data", "body", "title", "heading", "display"] }] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
