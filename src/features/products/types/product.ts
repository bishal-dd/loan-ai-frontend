// Loan products and the documents each one needs (the backend's app/catalogue.py, from Bank of Bhutan's website).
import type { components } from "@/src/lib/api-types";

type S = components["schemas"];

export type Product = S["ProductOut"];
export type Requirement = S["RequirementOut"];
export type Category = Product["category"];
export type Who = Requirement["who"];

export const CATEGORY_LABELS: Record<Category, string> = { personal: "Personal", business: "Business" };

/** Section headings for the documents, in the order the officer works through them. */
export const WHO_LABELS: Record<Who, string> = {
  applicant: "Applicant",
  guarantor: "Guarantor",
  business: "Business",
  property: "Property and collateral",
};
export const WHO_ORDER: Who[] = ["applicant", "business", "property", "guarantor"];
