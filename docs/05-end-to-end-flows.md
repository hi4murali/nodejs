# 05 — End-to-End Application Flows

These diagrams trace real user actions from the Angular UI through NestJS, Prisma, and PostgreSQL and back to the screen.

---

## 1. User Registration & Starter Category Provisioning

When a user registers, [auth.service.ts](../apps/api/src/auth/auth.service.ts) creates both the `User` row and 6 starter `Category` rows inside a single **atomic Prisma transaction** (`prisma.$transaction`). Either everything succeeds or nothing is written.


```mermaid
%%{init: {'theme': 'dark'}}%%
sequenceDiagram
    autonumber
    actor User as Browser User
    participant NG as RegisterComponent
    participant AuthCtrl as NestJS AuthController
    participant AuthSvc as AuthService
    participant PG as PostgreSQL (Prisma)

    User->>NG: Fill name, email, password and submit
    NG->>AuthCtrl: POST /api/auth/register
    AuthCtrl->>AuthSvc: ValidationPipe validates RegisterDto
    AuthSvc->>PG: Check unique email and hash password (bcryptjs)
    Note over AuthSvc,PG: Atomic prisma.$transaction
    AuthSvc->>PG: INSERT User + 6 starter Categories
    PG-->>AuthSvc: Committed user record
    AuthSvc-->>NG: 201 Created { accessToken, user }
    NG->>NG: Save JWT in localStorage and set user Signal
    NG-->>User: Navigate to /dashboard
```


---

## 2. Adding an Expense & Recalculating Dashboard Budgets

This flow shows how a `$150.00` expense travels through integer-cent conversion, ownership validation, database persistence, and live PostgreSQL `GROUP BY` aggregation.


```mermaid
%%{init: {'theme': 'dark'}}%%
sequenceDiagram
    autonumber
    actor User as Browser User
    participant TxUI as TransactionsComponent
    participant Intc as jwtInterceptor
    participant TxSvc as TransactionsService
    participant DashSvc as DashboardService
    participant PG as PostgreSQL

    User->>TxUI: Submit $150.00 Groceries expense in dialog
    TxUI->>TxUI: Convert dollars to 15000 integer cents
    TxUI->>Intc: POST /api/transactions
    Intc->>TxSvc: Attach Authorization Bearer JWT
    TxSvc->>PG: Verify category belongs to user and matches EXPENSE
    TxSvc->>PG: INSERT into transactions (amount_cents = 15000)
    PG-->>TxUI: 201 Created TransactionDto
    User->>DashSvc: Navigate to /dashboard (GET /api/dashboard/summary)
    Note over DashSvc,PG: Parallel groupBy queries for income, expenses, budgets
    DashSvc->>PG: Aggregate totals + spent per category for month
    PG-->>DashSvc: Groceries spent = 15000, limit = 20000
    DashSvc-->>User: Dashboard renders $150.00 expense and 75% On track
```


---

## 3. Protected Category Deletion (`409 Conflict`)

Because `Transaction.category` uses `onDelete: Restrict` in [schema.prisma](../apps/api/prisma/schema.prisma), PostgreSQL blocks deleting a category that still has transactions, and [all-exceptions.filter.ts](../apps/api/src/common/filters/all-exceptions.filter.ts) turns that constraint error into a clear message.


```mermaid
%%{init: {'theme': 'dark'}}%%
sequenceDiagram
    autonumber
    actor User as Browser User
    participant CatUI as CategoriesComponent
    participant CatSvc as CategoriesService
    participant PG as PostgreSQL
    participant Filter as AllExceptionsFilter

    User->>CatUI: Click Delete on "Subscriptions"
    CatUI->>CatSvc: DELETE /api/categories/:id
    CatSvc->>PG: Verify category ownership, then DELETE
    PG-->>Filter: Throws FK violation (Prisma P2003)
    Filter-->>CatUI: 409 Conflict ("Cannot delete a category that has existing transactions.")
    CatUI-->>User: Displays error banner and keeps category intact
```


---

## 4. Monthly Budget Health State Machine

Every budget row dynamically computes its health status in [budgets.service.ts](../apps/api/src/budgets/budgets.service.ts) (`computeBudgetMetrics`) based on the ratio of monthly `EXPENSE` spending to `limitCents`:


```mermaid
%%{init: {'theme': 'dark'}}%%
stateDiagram-v2
    [*] --> ON_TRACK : "spentCents / limitCents < 80%"
    ON_TRACK --> WARNING : "Expense brings usage to 80% - 100%"
    WARNING --> OVER_BUDGET : "Expense exceeds 100% (spent > limit)"
    ON_TRACK --> OVER_BUDGET : "Single large expense > limit"
    OVER_BUDGET --> WARNING : "Expense deleted or budget limit raised"
    WARNING --> ON_TRACK : "Expense deleted or budget limit raised"
```


---

**Previous:** [04 — Angular Frontend](./04-frontend-angular.md) · **Next:** [06 — Testing & Playwright](./06-testing-and-playwright.md)
