# AI-First Accounting Ecosystem

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-green)](https://nodejs.org/)

> A self-hostable, AI-native **accounting kernel + pluggable modules** OSS ecosystem.
> AI agents are first-class clients — the schema, views, and APIs are designed for machine consumption from day one.

---

## Quick Start

```bash
git clone <repo-url> && cd CreateAccountingApps
cp .env.example .env                    # edit environment variables
docker compose up -d                     # start PostgreSQL + MinIO
npm install                              # install dependencies
cd packages/core
npx drizzle-kit push                     # apply schema
npx tsx src/db/seed.ts                   # seed accounts, currencies, tax classes
npm run dev                              # start API server (port 3000)
cd ../web && npm run dev                 # start Web UI (port 5173)
```

---

## Architecture

```
                          ┌──────────────┐
                          │  Accounting   │  ← Phase 1 (MVP)
                          │   Kernel      │
                          └──────┬───────┘
                                 │
        ┌────────────┬───────────┼───────────┬────────────┐
        │            │           │           │            │
   Procurement    Sales      HR/Payroll   Reporting    Shared
   ─────────      ─────      ──────────   ─────────    ──────
   Purchase(P2)   Quote(P2)  Payroll(P3)  FinStmt(P2)  Bank(P2)
   Expense(P2)    Order(P2)  HR(P3)       Consol.(P3)  Workflow(P2)
                  Invoice(P2)             Tax(P3)      Reports(P2)
                                          Analytics(P2) Web UI(P1)
```

---

## Signed Amount Model

Journal lines use a **single signed `amount` column** instead of separate `debit` / `credit` columns:

| Convention | Value |
|------------|-------|
| **Positive** (`+`) | Debit entry |
| **Negative** (`-`) | Credit entry |
| **Balance constraint** | `SUM(amount) = 0` per journal |

This simplifies queries, aggregations, and AI / ML pipelines — no more `SUM(debit) - SUM(credit)` everywhere.

```jsonc
// Example: Buy office supplies ¥5,000 with cash
{
  "journal_date": "2025-04-01",
  "lines": [
    { "account_code": "7200", "amount": "5000" },   // Expense (debit)
    { "account_code": "1110", "amount": "-5000" }    // Cash (credit)
  ]
}
```

---

## Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| Language | TypeScript (Node.js 20+) | Type-safe across the stack |
| API | Hono | Lightweight, fast, edge-ready |
| ORM | Drizzle ORM | Type-safe SQL, schema-first |
| Database | PostgreSQL 16 | JSONB, reliability, extensions |
| Frontend | React + Vite + Mantine v7 | Component-based, rich UI kit |
| Validation | Zod | Runtime type checking |
| Auth | JWT (RS256) + API Key | Dual authentication |
| AI | Vercel AI SDK | Multi-provider abstraction |
| Container | Docker Compose | Local & production parity |
| File Storage | MinIO | S3-compatible, self-hostable |

---

## API Overview

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/journals` | GET / POST | List & create journals |
| `/api/v1/journals/:id` | GET / PUT / DELETE | Read, update, delete |
| `/api/v1/journals/:id/confirm` | POST | Confirm a draft journal |
| `/api/v1/journals/:id/reverse` | POST | Reverse a confirmed journal |
| `/api/v1/accounts` | GET / POST | List & create accounts |
| `/api/v1/reports/trial-balance` | GET | Trial balance report |
| `/api/v1/reports/profit-loss` | GET | Profit & loss statement |
| `/api/v1/reports/balance-sheet` | GET | Balance sheet |
| `/api/v1/reports/general-ledger` | GET | General ledger |
| `/api/v1/auth/login` | POST | JWT login |
| `/api/v1/ai/suggest` | POST | AI journal suggestion |

---

## Project Structure

```
packages/
├── core/                     # Accounting kernel (Phase 1)
│   └── src/
│       ├── api/routes/       # Hono route handlers
│       ├── api/middleware/    # Auth, RBAC, validation
│       ├── db/schema/        # Drizzle schema definitions
│       ├── repositories/     # Data access layer
│       ├── services/         # Business logic
│       └── validators/       # Zod schemas
├── web/                      # Web UI (Phase 1)
│   └── src/
│       ├── pages/            # Route pages
│       ├── components/       # UI components
│       └── lib/              # API client, utilities
└── modules/                  # Pluggable modules (Phase 2+)
```

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://...` |
| `JWT_SECRET_KEY` | JWT private key (RS256) | *required* |
| `JWT_PUBLIC_KEY` | JWT public key (RS256) | *required* |
| `MINIO_ENDPOINT` | MinIO endpoint | `localhost:9000` |
| `AI_PROVIDER` | AI provider (`anthropic`, `openai`) | `anthropic` |
| `AI_API_KEY` | AI provider API key | — |
| `PORT` | API server port | `3000` |

---

## RBAC

4 roles: `admin` / `editor` / `viewer` / `ai_agent`

| Action | admin | editor | viewer | ai_agent |
|--------|:-----:|:------:|:------:|:--------:|
| User management | ✓ | — | — | — |
| Create/update accounts | ✓ | — | — | — |
| Create journals | ✓ | ✓ | — | ✓ (draft) |
| Confirm/reverse journals | ✓ | ✓ | — | — |
| Read all data | ✓ | ✓ | ✓ | ✓ |
| AI suggestions | ✓ | ✓ | — | ✓ |

---

## Design Documents

| # | Document | Version | Content |
|---|----------|---------|---------|
| 00 | [system_concept.md](docs/00_system_concept.md) | v0.6.0 | System concept, 4-layer architecture, 15 components |
| 01 | [business_requirements.md](docs/01_business_requirements.md) | v0.2.1 | Business requirements (31 items) |
| 02 | [business_flows_and_usecases.md](docs/02_business_flows_and_usecases.md) | v0.3.1 | Business flows (17 flows, 39 use cases) |
| 03 | [functional_requirements.md](docs/03_functional_requirements.md) | v0.4.0 | Functional requirements (API specs, validation) |
| 04 | [system_requirements.md](docs/04_system_requirements.md) | v0.3.0 | System requirements (non-functional, infra) |
| 05 | [database_design.md](docs/05_database_design.md) | v0.4.0 | DB design (15 tables + 4 views + triggers) |
| 06 | [competitive_analysis.md](docs/06_competitive_analysis.md) | v0.1.0 | Competitive analysis |

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/awesome`)
3. Commit your changes
4. Push and open a Pull Request

---

## 日本語セクション

### 概要

AIが直接読み書きすることを前提にした、自己ホスト可能な「会計カーネル＋外付けモジュール＋AIプラグイン」型OSS会計エコシステムです。

### 設計原則

1. **AIファースト** — AI（LLM・エージェント）が主なクライアント
2. **カーネル最小主義** — 仕訳・元帳・残高・会計期間のみコアに持つ
3. **APIファースト** — APIだけでシステムが完全に動作する
4. **プラグインアーキテクチャ** — 業務ロジックは外付けモジュール
5. **データ主権** — 会計データは常にユーザーの管理下
6. **OSSかつセルフホスト** — Docker Compose一発で起動

### 符号方式（Signed Amount）

仕訳明細は `debit` / `credit` の2列ではなく、**符号付き `amount` 1列**を使用します:

- **正（+）**: 借方
- **負（-）**: 貸方
- **貸借一致制約**: `SUM(amount) = 0`

---

## License

MIT
