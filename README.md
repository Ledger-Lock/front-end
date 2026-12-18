# Ledger Lock Front-End

Angular 22 + Tailwind CSS v4 Single Page Application for the Ledger Lock digital wallet and utility bill-payment platform.

## Tech Stack

- Angular 22 (standalone components, signals, functional guards & interceptors)
- Tailwind CSS v4 + SCSS (`src/design-tokens.css` & `DESIGN.md`)
- TypeScript (strict mode)
- Vitest + `@vitest/coverage-v8`
- ESLint (`angular-eslint`) + Prettier
- Vercel SPA deployment (`vercel.json`)

## Prerequisites

- Node.js 24+ and npm 12+
- Running Ledger Lock Spring Boot backend on `http://localhost:8080` (for live API calls)

## Local Development

```bash
npm install
npm start
```

The dev server starts on `http://localhost:4200` and proxies `/api` and `/mock` requests to `http://localhost:8080` via `proxy.conf.json`.

## Quality, Coverage & Build

```bash
# Format & lint
npm run format
npm run format:check
npm run lint

# Unit tests & lcov coverage
npm run test:ci

# Production build (outputs to dist/front-end/browser)
npm run build
```

## CI/CD & Vercel Deployment

GitHub Actions workflows in `.github/workflows/` run formatting, ESLint, Vitest coverage, production build verification, SonarQube quality gate (`sonar-project.properties`), and production deployment to Vercel on `main` pushes.
