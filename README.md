# Loan document review (frontend)

Next.js review screen for the loan document checker. Loan officers upload an applicant's CID card,
payslip and salary certificate; the backend reads them with GLM-OCR, checks them, rates repayment
ability, and this UI lets the officer review, correct and approve.

The backend lives in a separate repo: `light-webx/loan-docs-backend`. Start it first (`docker compose up -d`).

## Run it

```bash
cp .env.example .env.local   # API_URL, default http://localhost:8080
pnpm install
pnpm dev                     # http://localhost:3000
```

The browser only talks to this Next.js server; it forwards `/api/*` to the backend (see `next.config.ts`).

## Useful commands

```bash
pnpm typecheck    # TypeScript
pnpm lint         # ESLint
pnpm api:types    # regenerate src/lib/api-types.ts after backend schema changes (backend must be running)
pnpm build        # production build
```

## Where things are

- `src/app/page.tsx`: applications list
- `src/app/applications/[id]/`: one application (documents, cross-checks, repayment rating, approve)
- `src/app/documents/[id]/`: review one document (image beside the extracted fields)
- `src/lib/api.ts`: API client

Fonts are bundled (`@fontsource-variable/inter`), not loaded from Google: the app must build and run offline inside a bank.
