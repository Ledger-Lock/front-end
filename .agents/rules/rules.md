# Ledger Lock Front-End — AI Agents Workspace Rules

## 1. Tech Stack & Conventions

- **Language & Framework:** TypeScript (strict) + Angular 22 (standalone components, signals, functional route guards, functional HTTP interceptors).
- **Selector Prefix:** Use `ll` (`ll-*` kebab-case for components, `ll*` camelCase for directives), enforced by `angular.json` and `eslint.config.mjs`.
- **Styling & Design System:** Tailwind CSS v4 + SCSS. Follow `DESIGN.md` at the repository root for color, type, spacing, shapes, and components, using Ledger Lock Emerald (`#14B87A`), Deep Emerald (`#0F9664`), and Ledger Pine (`#0E2A2B`) in place of the orange accents. Use tokens from `src/design-tokens.css` (Tailwind classes or CSS variables); never hard-code hex, px, or font values. `Sofia Sans` is the project substitute for `MarkForMC`, paired with `JetBrains Mono` for tabular financial numerals and references.
- **Deployment & Hosting:** Vercel SPA (`vercel.json` with `dist/front-end/browser` output and SPA fallback rewrite). Do not introduce Dockerfiles or container infrastructure in `front-end`.
- **API Connectivity:** Local development uses `proxy.conf.json` (`/api` and `/mock` -> `http://localhost:8080`). Production uses `src/environments/environment.prod.ts` (`https://ledger-lock-api.eyadsharkawy.tech`) with CORS configured on the backend.
- **Architecture:** Organize code into `src/app/core/` (`models`, `services`, `interceptors`, `guards`), `src/app/shared/` (`components`, `pipes`), `src/app/layout/`, and lazy-loaded `src/app/features/` (`auth`, `dashboard`, `wallet`, `payments`, `support`, `reconciliation`, `admin`).
- **Documentation:** Keep all Markdown files (`README.md`, `DESIGN.md`, `docs/prompt-log.md`) strictly emoji-free.

## 2. Design System Guidance

- If the project already has finished pages, read one before building another and reuse its logo, fonts, header, footer, buttons, drawings of the product, and facts exactly. Where a finished page and `DESIGN.md` differ, the finished page wins.
- What a page shows, and in which order, comes from Ledger Lock's product and the request: `DESIGN.md` was made from another company's site, so do not reuse its page story, pictures, or copy.
- Before finishing UI work, check the result against `DESIGN.md`, the finished pages, and the request.

## 3. Non-Negotiable Domain Rules

- **Money Precision & Formatting:** NEVER perform floating-point arithmetic on monetary amounts in the UI; treat API monetary values carefully and display all EGP amounts with explicit 2-decimal precision (`EGP 1,250.00`) and `.tabular-nums` (`font-variant-numeric: tabular-nums`).
- **Role-Aware RBAC:** Enforce role-based navigation and route guards matching the backend roles (`CUSTOMER`, `AGENT`, `SUPPORT`, `ADMIN`).
- **Idempotency:** Generate and preserve client `Idempotency-Key` headers/fields on wallet top-up and bill payment execution flows so retries replay safely.
- **Auditability:** Require non-blank audit reasons on refund requests, refund approvals/rejections, and support/admin account lifecycle mutations.
- **Configuration over Hardcoding:** Keep environment-specific API URLs in `src/environments/` and proxy rules in `proxy.conf.json`, never hardcoded in services.

## 4. Frontend UX, Async State & URL-Driven State

- **Disable Buttons During In-Flight Requests:** Every submit, mutation, or action button that triggers a backend request MUST be disabled while the request is in flight (`[disabled]="form.invalid || submitting()"`), show explicit pending feedback (e.g., `"Submitting..."` / spinner), and always clear the loading signal inside `finalize()` so neither success nor error leaves a button stuck.
- **Loading, Empty & Error States:** Always render dedicated loading indicators while fetching data, `EmptyStateComponent` when lists or search results are empty, and clear inline validation or normalized `ApiError` messages on failures.
- **URL-Driven Modals, Tabs & View State:** Persist open modals/dialogs, drawers, active page tabs, tabs inside modals, filters, sort order, and pagination in Angular route or query parameters (for example, `?tab=ledger`, `?modal=top-up`, `?modalTab=fields`, `?dialog=approve-refund`, `?page=0&type=TOP_UP&sort=desc`). Opening/closing modals or switching tabs must update query params via `Router.navigate([], { queryParams, queryParamsHandling: 'merge' })` so page refreshes, deep links, and browser Back/Forward navigation preserve exact UI state.
- **Accessibility & Keyboard Support:** Use native `<button>` and `<a>` elements, `role="dialog"` + `aria-modal="true"` on modals, Escape-to-close on dialogs, and `aria-label` on icon-only buttons.
- **Authoritative Financial State:** Never optimistically mutate wallet balances or payment statuses client-side; always re-fetch authoritative state from the backend after top-ups, payments, or refunds.
- **Clean Subscription & Polling Teardown:** Use `takeUntilDestroyed()` for all manual subscriptions and polling timers (e.g., `UNKNOWN` payment polling) so navigating away cancels in-flight work cleanly.
- **Responsive Mobile-First & Touch Targets:** Keep primary interactive controls `>= 44px` per `DESIGN.md` and wrap wide tables in `overflow-x-auto` so mobile viewports never overflow horizontally.
- **Copy-to-Clipboard for Financial IDs:** Provide one-click copy actions with toast confirmation for `paymentReference`, `idempotencyKey`, and `userId` UUIDs.
- **Global Top Loading Bar & Local Loading States:** Keep `TopLoadingBarComponent` mounted in `App` (driven by `LoadingBarService`, `loadingBarInterceptor`, and Angular `Router` navigation events) while preserving local loading states (skeleton loaders, inline spinners, and disabled submit buttons) on every form, card, and data view.
- **Below-the-Fold Footer & Full-Viewport Sections:** Keep the shell `<main>` container at full viewport minimum height (`min-h-svh`) and full-bleed hero/page sections sized to the viewport (`100svh`) so the footer never appears above the fold on initial load and is revealed only on scroll.
- **Custom Themed Select Dropdowns:** Never use raw native `<select>` / `<option>` dropdowns. Always use the shared `<ll-select-field>` (`SelectFieldComponent`) so triggers, chevrons, floating `Lifted Cream` listboxes, and active/hover option states match the Ledger Lock design system.
- **Brand Naming:** Always write `Ledger Lock` (two words) in UI copy, titles, metadata, and docs; reserve `ledger-lock` for URLs/keys and `ledgerLock*`/`MISSING_IN_LEDGERLOCK` strictly for backend API fields/enums.

## 5. TDD, Code Quality & Course Compliance

- **GitHub Flow:** Never push directly to `main` once feature development starts. Create short-lived feature/docs branches (`feat/...`, `fix/...`, `docs/...`), open a Pull Request, and require green CI checks (`lint-and-format.yml`, `test.yml`, `build-verify.yml`, `sonar.yml`) before merging.
- **TDD Workflow:** When asked to implement a new feature or service, write the failing Vitest unit test FIRST before writing production code.
- **Formatting & Linting:** Code must pass `npm run format:check` (Prettier) and `npm run lint` (`angular-eslint`) in CI (`lint-and-format.yml`). Run `npm run format` after generating or editing files.
- **Static Analysis & Coverage:** Run `npm run test:ci` (Vitest + v8 `lcov` coverage) and maintain `0` critical/blocker issues or new security hotspots in **SonarQube** (`sonar.yml`).
- **Commit Attribution:** Whenever AI generates >50% of a change, include `[AI: Antigravity]` in the Git commit message and append an entry to `/docs/prompt-log.md`.
