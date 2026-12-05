# LedgerFlow Visual Architecture & Learning Guide

Welcome to the **LedgerFlow** visual documentation. These guides explain how **Angular**, **NestJS**, **Node.js**, **Prisma**, **PostgreSQL**, and **Playwright** connect in one working full-stack application.

---

## Recommended Learning Path


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    Doc1["1. System Architecture<br/>(Monorepo, Ports, Docker)"]
    Doc2["2. Data Model & Prisma<br/>(Postgres Tables, Cents, Migrations)"]
    Doc3["3. NestJS Backend<br/>(Modules, Guards, Validation, Filters)"]
    Doc4["4. Angular Frontend<br/>(Routes, Signals, Interceptor, CSS)"]
    Doc5["5. End-to-End Flows<br/>(Auth, Budgets, Transactions, 409 Errors)"]
    Doc6["6. Testing & Playwright<br/>(Unit, API Integration, Browser E2E)"]

    Doc1 --> Doc2 --> Doc3 --> Doc4 --> Doc5 --> Doc6

    classDef guide fill:#1e293b,stroke:#63b3ed,color:#e2e8f0
    classDef flow fill:#1f3a33,stroke:#68d391,color:#e2e8f0
    classDef test fill:#3b2f4a,stroke:#b794f4,color:#e2e8f0

    class Doc1,Doc2,Doc3,Doc4 guide
    class Doc5 flow
    class Doc6 test
```


---

## Guide Index

| Guide | What You Will Learn | Primary Code Areas |
| :--- | :--- | :--- |
| [01 — System Architecture](./01-system-architecture.md) | How the browser, proxy, API server, ORM, and Docker database fit together | [package.json](../package.json), [docker-compose.yml](../docker-compose.yml), [packages/shared](../packages/shared/src/index.ts) |
| [02 — Data Model & Prisma](./02-data-model-and-prisma.md) | Tables, relations, `Restrict` vs `Cascade` deletes, integer cents, and migrations | [schema.prisma](../apps/api/prisma/schema.prisma), [seed.ts](../apps/api/prisma/seed.ts) |
| [03 — NestJS Backend](./03-backend-nestjs.md) | Request pipeline, JWT auth, DTO validation, Prisma error mapping, and endpoints | [apps/api/src](../apps/api/src/main.ts) |
| [04 — Angular Frontend](./04-frontend-angular.md) | Standalone routes, guards, Signals, HTTP JWT interceptor, and plain modern CSS | [apps/web/src/app](../apps/web/src/app/app.routes.ts), [styles.css](../apps/web/src/styles.css) |
| [05 — End-to-End Flows](./05-end-to-end-flows.md) | Sequence diagrams tracing real clicks from Angular through PostgreSQL and back | Full stack |
| [06 — Testing & Playwright](./06-testing-and-playwright.md) | How unit, API integration, and Playwright browser tests work together | [apps/api/test](../apps/api/test/app.e2e-spec.ts), [e2e](../e2e/playwright.config.ts) |
