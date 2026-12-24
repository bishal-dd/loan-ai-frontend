// Shapes come from the backend's OpenAPI schema (src/lib/api-types.ts, regenerate with `pnpm api:types`).
import type { components } from "@/src/lib/api-types";

type S = components["schemas"];

export type Application = S["ApplicationOut"];
export type AppStatus = S["AppStatus"];
export type Check = S["CheckOut"];
export type Audit = S["AuditOut"];
export type Eligibility = S["EligibilityOut"];
export type Rating = S["RatingOut"];
export type LoanRequestIn = S["LoanRequestIn"];
export type Loan = NonNullable<Application["loan"]>;
export type ChecklistItem = S["ChecklistItemOut"];
export type CheckItem = S["CheckItemOut"];
export type SlotState = ChecklistItem["state"];

export type CreateApplicationInput = { applicant_name?: string; reference?: string; product_key: string };
export type ApproveApplicationInput = { note?: string; override_reason?: string };
