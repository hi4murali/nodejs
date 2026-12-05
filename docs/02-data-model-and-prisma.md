# 02 — PostgreSQL Data Model & Prisma ORM

The database schema lives in [schema.prisma](../apps/api/prisma/schema.prisma). It defines four tables: `users`, `categories`, `transactions`, and `budgets`.

---

## Entity-Relationship Diagram


```mermaid
%%{init: {'theme': 'dark'}}%%
erDiagram
    USERS ||--o{ CATEGORIES : "owns"
    USERS ||--o{ TRANSACTIONS : "records"
    USERS ||--o{ BUDGETS : "sets"
    CATEGORIES ||--o{ TRANSACTIONS : "classifies (Restrict)"
    CATEGORIES ||--o{ BUDGETS : "caps (Cascade)"

    USERS {
        uuid id PK
        string email UK
        string password_hash
        string name
        string currency
        datetime created_at
    }

    CATEGORIES {
        uuid id PK
        uuid user_id FK
        string name
        enum type "INCOME or EXPENSE"
        string color
        datetime created_at
    }

    TRANSACTIONS {
        uuid id PK
        uuid user_id FK
        uuid category_id FK
        enum type "INCOME or EXPENSE"
        int amount_cents "Positive integer"
        string description
        date occurred_on
        string notes "Nullable"
    }

    BUDGETS {
        uuid id PK
        uuid user_id FK
        uuid category_id FK
        string month "YYYY-MM"
        int limit_cents "Positive integer"
    }
```


---

## Key Constraints & Indexes

| Table | Constraint / Index | Purpose |
| :--- | :--- | :--- |
| `users` | `UNIQUE (email)` | Prevents duplicate user accounts |
| `categories` | `UNIQUE (user_id, name, type)` | Lets a user have distinct Income and Expense categories without duplicates |
| `transactions` | `INDEX (user_id, occurred_on DESC)` | Keeps paginated monthly transaction history fast |
| `transactions` | `INDEX (user_id, category_id, occurred_on)` | Speeds up `groupBy` budget spending aggregations |
| `budgets` | `UNIQUE (user_id, category_id, month)` | Ensures at most one monthly budget per category, enabling clean `upsert` |

---

## Why Money Is Stored as Integer Cents

Floating-point numbers in JavaScript (`0.1 + 0.2 === 0.30000000000000004`) introduce rounding drift in financial sums. LedgerFlow avoids this completely:
- **Database & API:** Store and transfer `amountCents` and `limitCents` as integers (`$19.99` -> `1999`).
- **Angular UI:** Converts user dollar inputs via `Math.round(amountDollars * 100)` when saving, and formats integers back to currency strings with `formatCents()` from [packages/shared](../packages/shared/src/index.ts).

---

## Referential Integrity: `Cascade` vs. `Restrict`

Deleting a parent row behaves differently depending on what data integrity requires:


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    UserDel["Delete User"] -->|"Cascade"| CatDel["Deletes User Categories"]
    UserDel -->|"Cascade"| TxDel["Deletes User Transactions"]
    UserDel -->|"Cascade"| BudDel["Deletes User Budgets"]

    BudDel ~~~ CatDelManual

    CatDelManual["Delete Category"] -->|"Cascade"| BudDel2["Removes Monthly Budgets<br/>for that Category"]
    CatDelManual -->|"Restrict (if rows exist)"| Blocked["PostgreSQL FK Error (P2003)<br/>API returns 409 Conflict"]

    classDef action fill:#1e293b,stroke:#63b3ed,color:#e2e8f0
    classDef safe fill:#1f3a33,stroke:#68d391,color:#e2e8f0
    classDef err fill:#4a2525,stroke:#fc8181,color:#e2e8f0

    class UserDel,CatDelManual action
    class CatDel,TxDel,BudDel,BudDel2 safe
    class Blocked err
```


---

## Prisma Schema-to-Client Workflow

Whenever [schema.prisma](../apps/api/prisma/schema.prisma) changes, two Prisma commands keep SQL tables and TypeScript types in sync:


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    Schema["schema.prisma<br/>(Models & Relations)"] -->|"1. prisma migrate dev"| SQL["migration.sql<br/>(Versioned SQL)"]
    SQL -->|"2. Applies DDL"| PG[("PostgreSQL<br/>Tables & Indexes")]
    Schema -->|"3. prisma generate"| Client["Typed PrismaClient<br/>(Autocomplete in NestJS)"]

    classDef shared fill:#2d3748,stroke:#f6ad55,color:#e2e8f0
    classDef server fill:#1f3a33,stroke:#68d391,color:#e2e8f0
    classDef db fill:#3b2f4a,stroke:#b794f4,color:#e2e8f0

    class Schema,SQL shared
    class Client server
    class PG db
```


---

**Previous:** [01 — System Architecture](./01-system-architecture.md) · **Next:** [03 — NestJS Backend](./03-backend-nestjs.md)
