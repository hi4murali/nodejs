# 01 — High-Level System Architecture & Monorepo

LedgerFlow is an **npm workspaces monorepo** containing a single-page frontend (`Angular`), a REST API (`NestJS` on `Node.js`), a shared TypeScript contracts package, an ORM (`Prisma`), a relational database (`PostgreSQL`), and a browser test suite (`Playwright`).

---

## Technology Roles at a Glance

| Technology | Role in LedgerFlow | Why It Is Here |
| :--- | :--- | :--- |
| **Angular 19** | Browser UI (SPA) | Renders forms, tables, and dashboards using standalone components and Signals |
| **Plain Modern CSS** | Styling & Layout | Uses CSS custom properties, Grid, Flexbox, `@container` tables, and native `<dialog>` |
| **NestJS + Node.js** | REST API Server | Organizes auth, categories, transactions, budgets, and dashboard endpoints into modules |
| **Prisma ORM** | Database Client & Migrations | Converts TypeScript calls into SQL and keeps DB schema changes versioned |
| **PostgreSQL 16** | Relational Database | Stores users, categories, transactions, and monthly budgets inside Docker |
| **Playwright** | End-to-End Browser Tests | Drives a real Chromium browser against the running Angular + NestJS + Postgres stack |

---

## High-Level Runtime Architecture


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    UserBrowser["Browser Client<br/>(http://localhost:4200)"]

    subgraph FrontendZone["Angular Dev Server (:4200)"]
        NGApp["Angular 19 SPA<br/>(Components, Signals, Guards)"]
        DevProxy["Dev Proxy Rule<br/>(/api -> localhost:3001)"]
    end

    subgraph SharedZone["Shared Contracts"]
        SharedPkg["@ledgerflow/shared<br/>(DTOs & Money Helpers)"]
    end

    subgraph BackendZone["NestJS API Server (:3001)"]
        NestAPI["NestJS Controllers & Services<br/>(Auth, Transactions, Budgets)"]
        PrismaClient["PrismaService<br/>(Typed SQL Client)"]
    end

    subgraph DatabaseZone["Docker Compose (:5434)"]
        PostgresDB[("PostgreSQL 16<br/>(ledger_dev)")]
    end

    UserBrowser -->|"1. Loads HTML/JS/CSS"| NGApp
    NGApp -->|"2. Calls /api/*"| DevProxy
    DevProxy -->|"3. Forwards REST JSON + JWT"| NestAPI
    SharedPkg -.->|"Compile-time types"| NGApp
    SharedPkg -.->|"Compile-time types"| NestAPI
    NestAPI -->|"4. Queries & transactions"| PrismaClient
    PrismaClient -->|"5. SQL over TCP"| PostgresDB

    classDef client fill:#1e293b,stroke:#63b3ed,color:#e2e8f0
    classDef server fill:#1f3a33,stroke:#68d391,color:#e2e8f0
    classDef shared fill:#2d3748,stroke:#f6ad55,color:#e2e8f0
    classDef db fill:#3b2f4a,stroke:#b794f4,color:#e2e8f0

    class UserBrowser,NGApp,DevProxy client
    class NestAPI,PrismaClient server
    class SharedPkg shared
    class PostgresDB db
```


### Why the Angular Dev Proxy Matters
In local development, Angular runs on port `4200` and NestJS runs on port `3001`. Because [proxy.conf.json](../apps/web/proxy.conf.json) forwards every `/api/*` request from `:4200` to `:3001`, the Angular app simply calls `/api/transactions` with relative URLs and avoids browser CORS friction during development.

---

## Monorepo Package & Build Graph

An **npm workspace** links local packages together so `packages/shared` can be imported by name (`@ledgerflow/shared`) without publishing to npm.


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    Shared["packages/shared<br/>(@ledgerflow/shared)"]
    Api["apps/api<br/>(@ledgerflow/api)"]
    Web["apps/web<br/>(@ledgerflow/web)"]
    E2E["e2e<br/>(@ledgerflow/e2e)"]

    Shared -->|"Compiled first (npm run build:shared)"| Api
    Shared -->|"Compiled first (npm run build:shared)"| Web
    Api -->|"Started on :3002"| E2E
    Web -->|"Started on :4201"| E2E

    classDef shared fill:#2d3748,stroke:#f6ad55,color:#e2e8f0
    classDef server fill:#1f3a33,stroke:#68d391,color:#e2e8f0
    classDef client fill:#1e293b,stroke:#63b3ed,color:#e2e8f0
    classDef test fill:#3b2f4a,stroke:#b794f4,color:#e2e8f0

    class Shared shared
    class Api server
    class Web client
    class E2E test
```


---

## Isolated Development vs. Test Environments

A core production practice in LedgerFlow is **never letting automated tests wipe your development data**. One PostgreSQL container hosts two separate databases (`ledger_dev` and `ledger_test`), initialized via [init-db.sql](../docker/init-db.sql).


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    subgraph DevEnv["Local Development (npm run dev)"]
        DevWeb["Angular :4200"] --> DevApi["NestJS :3001"] --> DevDB[("ledger_dev<br/>(Seeded demo data)")]
    end

    subgraph TestEnv["Automated Tests (test:api / test:e2e)"]
        TestWeb["Angular :4201 / Supertest"] --> TestApi["NestJS :3002 / TestApp"] --> TestDB[("ledger_test<br/>(Truncated before runs)")]
    end

    PGHost["Docker Container: ledgerflow-postgres (:5434)"]
    DevDB --> PGHost
    TestDB --> PGHost

    classDef client fill:#1e293b,stroke:#63b3ed,color:#e2e8f0
    classDef server fill:#1f3a33,stroke:#68d391,color:#e2e8f0
    classDef db fill:#3b2f4a,stroke:#b794f4,color:#e2e8f0
    classDef shared fill:#2d3748,stroke:#f6ad55,color:#e2e8f0

    class DevWeb,TestWeb client
    class DevApi,TestApi server
    class DevDB,TestDB db
    class PGHost shared
```


---

**Next:** [02 — Data Model & Prisma](./02-data-model-and-prisma.md)
