# Ledger Lock (`Ledger-Lock/front-end`) — Digital Wallet & Bill Payment UI (v1.0.0)

## 1. Project Overview

Ledger Lock (`Ledger-Lock/front-end`, release `1.0.0`) is the Angular 22 Single Page Application for the Ledger Lock Egyptian EGP digital wallet and utility bill-payment platform (paired with the [Ledger Lock Back-End](https://github.com/Ledger-Lock/back-end)). It provides role-aware workflows for customers, retail agents, support staff, and administrators while enforcing strict monetary formatting (`EGP 1,250.00` with `tabular-nums`), idempotent top-up and payment submissions, authoritative backend state synchronization, and URL-driven modal/tab/filter state.

---

## 2. Key Features & Role-Based Routes

| Route                 | Allowed Roles                  | Capabilities                                                                                                                                                                    |
| :-------------------- | :----------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/`                   | Public                         | Product landing page                                                                                                                                                            |
| `/login`, `/register` | Unauthenticated (`guestGuard`) | JWT login and account registration                                                                                                                                              |
| `/dashboard`          | All authenticated              | Role-aware account and activity overview                                                                                                                                        |
| `/wallet`             | `CUSTOMER`, `AGENT`            | Available/held EGP balances, idempotent wallet top-ups, and ledger history                                                                                                      |
| `/payments/pay`       | `CUSTOMER`, `AGENT`            | Biller catalog with category quick-filter pills, live balance/shortfall top-up CTA, customer picker for retail agents, bill inquiry with fee quote, and idempotent bill payment |
| `/payments/lookup`    | All authenticated              | Unified live-debounced multi-field payment search, 5s `UNKNOWN` auto-polling, state history, and customer/support refund workflows                                              |
| `/support/accounts`   | `SUPPORT`, `ADMIN`             | Unified live-debounced account search, profile/wallet inspection, verification upgrades, `SUPPORT`-only block/unblock, and `ADMIN` staff provisioning                           |
| `/reconciliation`     | `SUPPORT`, `ADMIN`             | Settlement CSV upload and discrepancy report inspection                                                                                                                         |
| `/admin/billers`      | `ADMIN`                        | Biller, service, and dynamic input field catalog management                                                                                                                     |
| `/admin/daily-totals` | `ADMIN`                        | Daily transaction volume, fee, commission, and failure aggregation                                                                                                              |
| `/admin/config`       | `ADMIN`                        | Runtime fee rules, promotions, and fraud limit configuration                                                                                                                    |

---

## 3. Architecture Overview

The application uses standalone Angular components, signals, functional route guards, and functional HTTP interceptors under `src/app/`:

```text
src/app/
├── core/         # Domain models, HTTP API services, auth/loading-bar interceptors, auth & role guards
├── shared/       # Reusable UI components (select-field, customer-picker, confirm-reason-dialog, status-badge, page-header, empty-state, top-loading-bar, toast-container) and pipes (egp-currency, short-id)
├── layout/       # Authenticated application shell (navigation, header, footer)
└── features/     # Lazy-loaded feature modules:
    ├── landing/         # Public landing page
    ├── auth/            # Login and registration
    ├── dashboard/       # Role-aware dashboard
    ├── wallet/          # Wallet balances, top-ups, and ledger entries
    ├── payments/        # Bill payment execution and payment lookup/refunds
    ├── support/         # Support account lifecycle management
    ├── reconciliation/  # Settlement CSV ingestion and discrepancy reports
    └── admin/           # Biller catalog, daily totals, and runtime configuration
```

**Frontend Engineering Conventions:**

- **Path Aliases & Barrels:** TypeScript `paths` in [tsconfig.json](./tsconfig.json) map `@ledger-lock/core/*`, `@ledger-lock/shared` ([src/app/shared/index.ts](./src/app/shared/index.ts)), `@ledger-lock/shared/*`, `@ledger-lock/layout/*`, and `@ledger-lock/env/*`.
- **Feature Modularity:** Multi-page features define co-located `*.routes.ts` files (`auth.routes.ts`, `payments.routes.ts`, `admin.routes.ts`) loaded from [app.routes.ts](./src/app/app.routes.ts), and complex views decompose presentational UI into feature-local `components/` subdirectories with co-located `*.spec.ts` unit tests.
- **Design System:** Styled with Tailwind CSS v4 + SCSS using tokens in [src/design-tokens.css](./src/design-tokens.css) and [DESIGN.md](./DESIGN.md) (`Ledger Lock Emerald`, `Deep Emerald`, `Ledger Pine`, `Sofia Sans`, and `JetBrains Mono`).
- **Selector Prefix:** All components and directives use the `ll` prefix (`ll-*` / `ll*`), enforced by [angular.json](./angular.json) and [eslint.config.mjs](./eslint.config.mjs).
- **SEO & Crawl Metadata:** Public landing metadata includes JSON-LD structured data, [sitemap.xml](./public/sitemap.xml), and [robots.txt](./public/robots.txt) disallow rules for authenticated routes.
- **Financial & Async Safety:** No client-side floating-point arithmetic or optimistic balance mutations; buttons disable inside `finalize()` during in-flight requests; polling and subscriptions clean up via `takeUntilDestroyed()`.

---

## 4. Technology Stack

| Layer                | Technology & Verified Version                                                          | Source                              |
| :------------------- | :------------------------------------------------------------------------------------- | :---------------------------------- |
| Application Release  | `1.0.0`                                                                                | `package.json`                      |
| Framework            | Angular `22.1.0` (standalone components, signals, `@angular/router`, `@angular/forms`) | `package.json`                      |
| Language             | TypeScript `6.0` (strict mode)                                                         | `package.json`, `tsconfig.json`     |
| Styling              | Tailwind CSS `4.3.5` + PostCSS + SCSS                                                  | `package.json`, `.postcssrc.json`   |
| Testing & Coverage   | Vitest `4.0.8` + `@vitest/coverage-v8` + `jsdom`                                       | `package.json`                      |
| Linting & Formatting | ESLint `10` (`angular-eslint` `22.8.0`) + Prettier `3.8.1`                             | `package.json`, `eslint.config.mjs` |
| Hosting              | Vercel SPA (`dist/front-end/browser`, SPA fallback rewrite)                            | `vercel.json`                       |

---

## 5. Prerequisites, Configuration, and Local Development

### Prerequisites

- **Node.js 24+** and **npm 12+** (`packageManager`: `npm@12.0.2`)
- **Running Ledger Lock Back-End** on `http://localhost:8080` for live API calls

### API Connectivity

- **Local Development:** [proxy.conf.json](./proxy.conf.json) proxies `/api` and `/mock` requests to `http://localhost:8080`.
- **Production:** [src/environments/environment.prod.ts](./src/environments/environment.prod.ts) targets `https://ledger-lock-api.eyadsharkawy.tech`.

### Quick Start

```bash
git clone https://github.com/Ledger-Lock/front-end.git && cd front-end
npm install
npm start
```

The development server starts on `http://localhost:4200`.

---

## 6. Testing, Linting, and Build

```bash
# Format source and Markdown files with Prettier
npm run format

# Verify Prettier formatting without modifying files
npm run format:check

# Run ESLint (angular-eslint)
npm run lint

# Run Vitest unit tests with v8 lcov coverage
npm run test:ci

# Build production bundle (outputs to dist/front-end/browser)
npm run build
```

---

## 7. CI/CD & Vercel Deployment

- **GitHub Actions Workflows:**
  - [ci.yml](./.github/workflows/ci.yml) — Orchestrates PR and `main` push checks:
    - [lint-and-format.yml](./.github/workflows/lint-and-format.yml) — Prettier format check + ESLint
    - [test.yml](./.github/workflows/test.yml) — `npm run test:ci` + coverage artifact upload
    - [build-verify.yml](./.github/workflows/build-verify.yml) — Production `ng build` verification
    - [sonar.yml](./.github/workflows/sonar.yml) — SonarQube scan & quality gate ([sonar-project.properties](./sonar-project.properties))
    - [deploy.yml](./.github/workflows/deploy.yml) — Production deployment to Vercel on `main` pushes
- **Vercel Configuration:** [vercel.json](./vercel.json) configures `npm run build`, output directory `dist/front-end/browser`, SPA fallback rewrites (`/(.*) -> /index.html`), and disables automatic Vercel Git integration in favor of the CI pipeline.

---

## 8. Documentation Index

- [Design System Specification (`DESIGN.md`)](./DESIGN.md)
- [AI Agents Workspace Rules (`AGENTS.md`)](./AGENTS.md)
- [AI Prompt Log (`docs/prompt-log.md`)](./docs/prompt-log.md)
- [Ledger Lock Back-End (`Ledger-Lock/back-end`)](https://github.com/Ledger-Lock/back-end)
