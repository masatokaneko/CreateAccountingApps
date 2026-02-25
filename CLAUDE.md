# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI-first, self-hostable accounting ecosystem (OSS). An accounting kernel + pluggable modules architecture where AI agents are first-class API clients. Currently in Phase 1 (MVP): accounting kernel (`packages/core`) + Web UI (`packages/web`).

## Commands

```bash
# Infrastructure (PostgreSQL on port 5433, MinIO on 9000/9001)
docker compose up -d

# Install dependencies (npm workspaces)
npm install

# Database setup (run from packages/core)
npm run db:push -w packages/core       # Push schema via drizzle-kit
npm run db:migrate -w packages/core     # Run migrations
npm run db:seed -w packages/core        # Seed accounts, currencies, tax classes
npm run db:studio -w packages/core      # Open Drizzle Studio

# Development servers
npm run dev:core                        # API server (port 3000) — tsx watch
npm run dev:web                         # Web UI (port 5173) — Vite

# Testing (Vitest)
npm test                                # All packages
npm run test -w packages/core           # Core only
npm run test -w packages/web            # Web only
npm run test:watch -w packages/core     # Watch mode
npm run test:coverage -w packages/core  # With coverage

# Quality checks
npm run typecheck                       # TypeScript (both packages)
npm run lint                            # ESLint (both packages)

# Pre-PR check
npm run typecheck && npm run lint && npm test
```

## Architecture

**Monorepo** using npm workspaces with two packages:

### `packages/core` — Accounting Kernel (Hono API)

Layered architecture: **Routes → Services → Repositories → Drizzle ORM → PostgreSQL**

- `src/index.ts` — Hono app setup with middleware chain: security-headers → cors → requestId → error → auth → rbac → audit → rate-limit
- `src/api/routes/` — Route handlers; each route file creates its own `Hono<AppEnv>` instance
- `src/api/middleware/` — Auth (JWT + API Key with `ak_` prefix), RBAC (`requireRole()`), validation, audit logging
- `src/services/` — Business logic (journal lifecycle: draft → confirmed → reversed)
- `src/repositories/` — Data access via Drizzle ORM
- `src/validators/` — Zod schemas for request validation
- `src/db/schema/` — Drizzle table definitions + 4 PostgreSQL views
- `src/config/env.ts` — Zod-validated environment config (singleton)
- `src/types/api.ts` — Shared API response/error types
- `src/api/errors.ts` — `ApiError` class with typed error codes mapped to HTTP status
- `src/api/helpers.ts` — `ok()` response helper, `getValidatedBody()`, `getRequestId()`

### `packages/web` — Web UI (React + Vite)

- React 19, Mantine v7, TanStack Query, React Router v7
- `src/app/Router.tsx` — Route definitions with `RequireAuth` guard
- `src/lib/api.ts` — API client
- `src/hooks/useAuth.tsx` — Auth context
- Vite proxies `/api` to `http://localhost:3002`

## Key Design Decisions

- **Signed amount model**: Journal lines use a single `amount` column (positive = debit, negative = credit). Balance constraint: `SUM(amount) = 0` per journal.
- **Journal lifecycle**: `draft` → `confirmed` → `reversed` (+ soft delete for drafts). Only drafts are editable/deletable.
- **Dual auth**: JWT (RS256) for user sessions, API Keys (`ak_` prefix) for programmatic access.
- **RBAC**: 4 roles — `admin`, `editor`, `viewer`, `ai_agent`. AI agents can only create draft journals.
- **AI-safe view**: `v_ai_safe_transactions` excludes PII (`created_by`) and only shows confirmed/reversed entries.
- **Fiscal period**: Derived from `journal_date` as `YYYY-MM`. Closed periods are configured via `CLOSED_PERIODS` env var.
- **Amount precision**: `numeric(18,2)` in PostgreSQL; amounts validated against `MAX_AMOUNT_CENTS = 999999999999999999n`.

## Naming Conventions

| Target | Convention | Example |
|--------|-----------|---------|
| Files | kebab-case | `journal-service.ts` |
| Variables/functions | camelCase | `createJournal()` |
| Types/classes | PascalCase | `JournalEntry` |
| DB columns | snake_case | `created_at` |
| API request/response fields | snake_case | `journal_date` |
| Env vars | UPPER_SNAKE_CASE | `DATABASE_URL` |

## Commit Messages

Use Japanese with conventional prefixes: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`

## Design Documents

Located in `docs/` (5 categories, 20 files). See [docs/README.md](docs/README.md) for full index.

- **SSOT for API specs**: `docs/03_requirements/04_functional-requirements.md`
- **SSOT for DB schema**: `docs/04_reference/02_database-design.md`
- **Architecture**: `docs/02_explanation/02_architecture.md`
- **Getting Started**: `docs/01_getting-started/`

## Language

User works in Japanese. Reports, explanations, and summaries should be in Japanese. Code (variables, comments) is in English.
