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

Same layout as the company's other Next.js apps: thin route files, code grouped by feature, TanStack Query for data.

```
src/
  app/                    routes only: each page.tsx renders a feature page; layout.tsx, providers.tsx (QueryClient)
  config/routes.ts        every URL in one place
  components/ui/          small shared pieces (alert, status-badge, image-viewer, logo) + index.ts
  features/
    applications/         list (ApplicationsPage) and one application (ApplicationPage)
    documents/            review one document (DocumentReviewPage)
    repayment/            the repayment rating card
    shared/               UserBox, useAction (one error message per screen)
  lib/                    api-client.ts (fetch + X-User), api-types.ts (generated), format.ts, cn.ts
```

Each feature has `api/` (fetch calls), `hooks/` (TanStack Query `useQuery` / `useMutation`; mutations
invalidate the queries they change, so screens update without a reload), `types/` and `ui/`.
Screens poll while the model is reading a document, and refetch when shown again.

Fonts are bundled (`@fontsource-variable/inter`), not loaded from Google: the app must build and run offline inside a bank.
