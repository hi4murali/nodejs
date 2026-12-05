# LedgerFlow — Expense & Budget Tracker

A production-structured full-stack learning application built with **Angular**, **NestJS**, **Node.js**, **PostgreSQL**, **Prisma**, and **Playwright** in an npm workspaces monorepo.

> **New to this stack?** Start with the **[Visual Architecture & Learning Guide](./docs/README.md)** in `docs/`—6 step-by-step Mermaid-illustrated guides covering the system architecture, Prisma/Postgres schema, NestJS pipeline, Angular Signals/CSS, end-to-end sequences, and Playwright testing.

---

## Architecture Overview


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart LR
    subgraph ClientLayer["Browser and E2E Runner"]
        PW["Playwright E2E<br>(POM + storageState)"]
        NG["Angular 19 SPA<br>(Standalone + Signals + Plain CSS)"]
    end

    subgraph ApiLayer["Node.js Server (NestJS)"]
        API["NestJS REST API<br>(JWT, ValidationPipe, Swagger)"]
        ORM["Prisma ORM<br>(Typed Client + Migrations)"]
    end

    subgraph DataLayer["Docker Compose"]
        PG[("PostgreSQL 16<br>(ledger_dev + ledger_test)")]
    end

    PW -->|"Drives UI flows"| NG
    NG -->|"REST JSON + Bearer JWT<br>(/api proxy)"| API
    API -->|"Type-safe queries &<br>aggregations"| ORM
    ORM -->|"SQL over TCP"| PG

    classDef client fill:#2d3748,stroke:#63b3ed,color:#e2e8f0
    classDef server fill:#2c3e50,stroke:#68d391,color:#e2e8f0
    classDef db fill:#3b2f4a,stroke:#b794f4,color:#e2e8f0

    class PW,NG client
    class API,ORM server
    class PG db
```


### Workspace Structure

```text
.
├── packages/
│   └── shared/          # @ledgerflow/shared — shared DTOs, types, and currency/month helpers
├── apps/
│   ├── api/             # @ledgerflow/api — NestJS REST API, Prisma schema, migrations, seed, Jest tests
│   └── web/             # @ledgerflow/web — Angular standalone SPA with plain modern CSS
├── e2e/                 # @ledgerflow/e2e — Playwright Page Objects, auth setup, and full-stack specs
├── docker/              # Postgres initialization SQL (creates ledger_test alongside ledger_dev)
├── docker-compose.yml   # PostgreSQL 16 container on host port 5434
└── package.json         # Root npm workspaces and unified scripts
```

---

## Quick Start

### Prerequisites
- Node.js `>= 22`
- Docker / Docker Compose

### 1. Start PostgreSQL and initialize the database
```bash
cp .env.example .env
npm install
npm run db:up
npm run build:shared
npm run db:migrate
npm run db:seed
```

### 2. Run the full stack in development
```bash
npm run dev
```
- **Angular UI:** `http://localhost:4200` (proxies `/api` to `http://localhost:3001`)
- **NestJS API:** `http://localhost:3001/api`
- **Swagger UI:** `http://localhost:3001/api/docs`
- **Health check:** `http://localhost:3001/api/health`

**Demo credentials** (seeded by `npm run db:seed`):
- **Email:** `demo@ledgerflow.dev`
- **Password:** `DemoPass123!`

---

## Useful Commands

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Build `@ledgerflow/shared` and start NestJS (`3001`) + Angular (`4200`) together |
| `npm run build` | Production build for `shared`, `api`, and `web` |
| `npm run db:up` / `db:down` | Start or stop the PostgreSQL Docker container |
| `npm run db:migrate` | Apply Prisma migrations to `ledger_dev` |
| `npm run db:seed` | Upsert demo user, categories, budgets, and sample transactions |
| `npm run db:studio` | Open Prisma Studio to inspect PostgreSQL rows |
| `npm run test:api` | Run NestJS Jest unit tests + Supertest integration tests (`ledger_test`) |
| `npm run test:e2e` | Run Playwright E2E suite against live Angular + NestJS + `ledger_test` |

---

## Guided Learning Path (Tracing One Action End-to-End)

To understand how every layer connects, trace **adding a transaction and watching budget progress update**:

1. **Shared Contract (`packages/shared/src/index.ts`)**
   - `TransactionDto`, `BudgetStatusDto`, `DashboardSummaryDto`, and `formatCents()` live here so backend and frontend agree on exact types and integer-cent math.
2. **Angular UI & HTTP Layer (`apps/web/src/app/`)**
   - **Form & Dialog:** [transactions.component.ts](file:///Users/murali/dev/scrap/nodejs/apps/web/src/app/features/transactions/transactions.component.ts) collects dollars in a typed Reactive Form inside a native `<dialog>` and converts to integer cents (`Math.round(amountDollars * 100)`).
   - **Interceptor & Guard:** [jwt.interceptor.ts](file:///Users/murali/dev/scrap/nodejs/apps/web/src/app/core/interceptors/jwt.interceptor.ts) attaches the `Authorization: Bearer <token>` header to `/api/*` requests and logs out on `401`, while [auth.guard.ts](file:///Users/murali/dev/scrap/nodejs/apps/web/src/app/core/guards/auth.guard.ts) protects private routes.
   - **Shared Month Signal:** [month-state.service.ts](file:///Users/murali/dev/scrap/nodejs/apps/web/src/app/core/services/month-state.service.ts) broadcasts the active `YYYY-MM` month across Dashboard, Transactions, and Budgets using Angular Signals.
3. **NestJS Controller, Validation, & Exception Mapping (`apps/api/src/`)**
   - **Bootstrap:** [main.ts](file:///Users/murali/dev/scrap/nodejs/apps/api/src/main.ts) wires global `ValidationPipe`, `helmet`, CORS, Swagger, and [all-exceptions.filter.ts](file:///Users/murali/dev/scrap/nodejs/apps/api/src/common/filters/all-exceptions.filter.ts).
   - **Transactions Endpoint:** [transactions.controller.ts](file:///Users/murali/dev/scrap/nodejs/apps/api/src/transactions/transactions.controller.ts) validates `CreateTransactionDto` and delegates to [transactions.service.ts](file:///Users/murali/dev/scrap/nodejs/apps/api/src/transactions/transactions.service.ts), which verifies category ownership and type alignment (`INCOME` vs `EXPENSE`).
   - **Budget & Dashboard Aggregation:** [budgets.service.ts](file:///Users/murali/dev/scrap/nodejs/apps/api/src/budgets/budgets.service.ts) and [dashboard.service.ts](file:///Users/murali/dev/scrap/nodejs/apps/api/src/dashboard/dashboard.service.ts) aggregate monthly expenses with Prisma `groupBy` to compute `ON_TRACK`, `WARNING` (>= 80%), and `OVER_BUDGET` (> 100%).
4. **PostgreSQL & Prisma Schema (`apps/api/prisma/schema.prisma`)**
   - Stores monetary values as `Int` cents (`amountCents`, `limitCents`) to eliminate floating-point rounding drift.
   - Uses `onDelete: Restrict` on `Transaction.category` so deleting a category with existing transactions raises Prisma `P2003`, which `AllExceptionsFilter` translates into a clean `409 Conflict` API response.
5. **Automated Verification (`apps/api/test/` & `e2e/`)**
   - **API Integration Tests:** [app.e2e-spec.ts](file:///Users/murali/dev/scrap/nodejs/apps/api/test/app.e2e-spec.ts) boots the NestJS app against `ledger_test` and exercises auth, CRUD, `409` conflict protection, and dashboard totals via Supertest.
   - **Playwright E2E Tests:** [playwright.config.ts](file:///Users/murali/dev/scrap/nodejs/e2e/playwright.config.ts) launches the API on port `3002` (`ledger_test`) and Angular on port `4201`, resets the test DB in [auth.setup.ts](file:///Users/murali/dev/scrap/nodejs/e2e/tests/auth.setup.ts), saves `storageState`, and runs real browser journeys in [budget-and-transactions.spec.ts](file:///Users/murali/dev/scrap/nodejs/e2e/tests/budget-and-transactions.spec.ts) and [categories.spec.ts](file:///Users/murali/dev/scrap/nodejs/e2e/tests/categories.spec.ts).
