# 06 — Testing Strategy & Playwright E2E

LedgerFlow uses three complementary test layers so logic bugs, API contract regressions, and real browser UI issues are each caught at the right level.

---

## Three-Layer Testing Pyramid


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    E2E["Layer 3: Playwright E2E Tests (e2e/tests/)<br/>Real Chromium + Angular (:4201) + NestJS (:3002) + ledger_test"]
    Integ["Layer 2: Supertest API Integration (apps/api/test/)<br/>Real NestJS App + Prisma + PostgreSQL (ledger_test)"]
    Unit["Layer 1: Jest Unit Tests (apps/api/src/**/*.spec.ts)<br/>Fast pure logic & mocked Prisma checks"]

    Unit --> Integ --> E2E

    classDef unit fill:#1f3a33,stroke:#68d391,color:#e2e8f0
    classDef integ fill:#2d3748,stroke:#f6ad55,color:#e2e8f0
    classDef e2e fill:#1e293b,stroke:#63b3ed,color:#e2e8f0

    class Unit unit
    class Integ integ
    class E2E e2e
```


---

## How Playwright Orchestrates a Full-Stack Run

When you run `npm run test:e2e`, [playwright.config.ts](../e2e/playwright.config.ts) starts the backend on port `3002` (connected to `ledger_test`) and the Angular frontend on port `4201`, runs a one-time auth setup, and executes every spec with deterministic state.


```mermaid
%%{init: {'theme': 'dark'}}%%
sequenceDiagram
    autonumber
    participant PW as Playwright Runner
    participant API as NestJS API (:3002)
    participant Web as Angular SPA (:4201)
    participant DB as PostgreSQL (ledger_test)

    PW->>API: Start server and poll /api/health
    PW->>Web: Start ng serve --proxy-config proxy.e2e.conf.json
    Note over PW,DB: Project 1: setup (auth.setup.ts)
    PW->>DB: TRUNCATE all tables via db-reset.ts
    PW->>Web: Register e2e@ledgerflow.dev in Chromium
    Web->>API: POST /api/auth/register
    API->>DB: Persist user + starter categories
    PW->>PW: Save cookies & localStorage to e2e/.auth/user.json
    Note over PW,DB: Project 2: chromium specs (reuse storageState)
    PW->>Web: Run auth, budget-and-transactions, and categories specs
    Web->>API: Authenticated REST calls via /api proxy
    API->>DB: Verify real persistence across page.reload()
```


---

## Playwright Best Practices Used in `e2e/`

- **Auth `storageState` Reuse ([auth.setup.ts](../e2e/tests/auth.setup.ts)):** Registers and signs in once during the `setup` project, then saves `localStorage` JWT state into `e2e/.auth/user.json` so subsequent specs start already authenticated (`auth.spec.ts` explicitly clears `storageState` to test unauthenticated guards).
- **Page Object Model ([e2e/pages/](../e2e/pages/transactions.page.ts)):** Wraps UI selectors and multi-step actions (`txPage.addTransaction(...)`, `budgetsPage.setBudget(...)`) so test specs read like user stories.
- **Accessible Locators:** Uses `getByRole`, `getByLabel`, and `getByText` instead of brittle CSS class chains, verifying screen-reader labels and keyboard-accessible controls alongside functionality.

---

**Previous:** [05 — End-to-End Flows](./05-end-to-end-flows.md) · **Index:** [Visual Learning Guide](./README.md)
