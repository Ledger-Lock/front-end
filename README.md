# LedgerLock Front-End

Angular 22 + Tailwind CSS v4 Single Page Application for the LedgerLock digital wallet and utility bill-payment platform.

## Tech Stack

- Angular 22 (standalone components, signals, functional guards & interceptors)
- Tailwind CSS v4 + SCSS
- TypeScript (strict mode)
- Vitest (unit tests)

## Prerequisites

- Node.js 24+ and npm 12+
- Running LedgerLock Spring Boot backend on `http://localhost:8080` (for live API calls)

## Local Development

```bash
npm install
npm start
```

The dev server starts on `http://localhost:4200` and proxies `/api` and `/mock` requests to `http://localhost:8080` via `proxy.conf.json`.

## Build & Test

```bash
# Production build
npm run build

# Run unit tests once
npm test -- --watch=false
```
