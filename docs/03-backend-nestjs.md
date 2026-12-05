# 03 — NestJS & Node.js Backend

The backend lives in [apps/api/src](../apps/api/src/main.ts) and follows NestJS's modular **Controller -> Service -> Prisma** architecture. Every incoming HTTP request passes through a standardized security, validation, and error-handling pipeline.

---

## NestJS Request Lifecycle Pipeline


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    Req["Incoming HTTP Request<br/>(/api/*)"]
    Sec["Security Middleware<br/>(Helmet Headers + CORS)"]
    Log["LoggingInterceptor<br/>(Measures Request Timing)"]
    Guard["JwtAuthGuard + JwtStrategy<br/>(Verifies Bearer JWT -> req.user)"]
    Pipe["Global ValidationPipe<br/>(DTO Class-Validator + Whitelist)"]
    Ctrl["Feature Controller<br/>(Extracts @CurrentUser & Params)"]
    Svc["Feature Service<br/>(Business Rules & Ownership)"]
    DB["PrismaService -> PostgreSQL"]
    Resp["2xx JSON Response"]
    ErrFilter["AllExceptionsFilter<br/>(Formats Errors & Prisma Codes)"]

    Req --> Sec --> Log --> Guard --> Pipe --> Ctrl --> Svc --> DB --> Resp
    Guard -.->|"401 Unauthorized"| ErrFilter
    Pipe -.->|"400 Bad Request"| ErrFilter
    Svc -.->|"404 / 409 / 400"| ErrFilter
    DB -.->|"P2002 / P2025 / P2003"| ErrFilter

    classDef client fill:#1e293b,stroke:#63b3ed,color:#e2e8f0
    classDef server fill:#1f3a33,stroke:#68d391,color:#e2e8f0
    classDef db fill:#3b2f4a,stroke:#b794f4,color:#e2e8f0
    classDef err fill:#4a2525,stroke:#fc8181,color:#e2e8f0

    class Req,Resp client
    class Sec,Log,Guard,Pipe,Ctrl,Svc server
    class DB db
    class ErrFilter err
```


### What Each Layer Enforces
- **Security ([main.ts](../apps/api/src/main.ts)):** Adds `/api` prefix, `helmet()` headers, CORS origin check, and Swagger OpenAPI UI at `/api/docs`.
- **Auth Guard ([jwt.strategy.ts](../apps/api/src/auth/jwt.strategy.ts)):** Extracts the JWT from `Authorization: Bearer ...`, verifies its signature with `JWT_SECRET`, confirms the user exists in PostgreSQL, and attaches `{ id, email }` to the request.
- **ValidationPipe:** Strips unknown fields (`whitelist: true`), rejects extra properties (`forbidNonWhitelisted: true`), and coerces query/body types into DTO classes.
- **Exception Filter ([all-exceptions.filter.ts](../apps/api/src/common/filters/all-exceptions.filter.ts)):** Guarantees every failure returns a uniform JSON structure (`{ statusCode, error, message, path, timestamp }`).

---

## NestJS Module Dependency Graph


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    AppMod["AppModule<br/>(Root Composition)"]

    subgraph CoreInfra["Global & Infrastructure Modules"]
        ConfigMod["ConfigModule<br/>(Env Validation)"]
        PrismaMod["PrismaModule (@Global)<br/>(DB Connection Pool)"]
        HealthMod["HealthModule<br/>(/api/health)"]
        AuthMod["AuthModule<br/>(Register, Login, JWT)"]
    end

    subgraph DomainFeatures["Domain Feature Modules"]
        CatMod["CategoriesModule<br/>(Buckets)"]
        TxMod["TransactionsModule<br/>(Ledger CRUD)"]
        BudMod["BudgetsModule<br/>(Monthly Limits)"]
        DashMod["DashboardModule<br/>(Aggregations)"]
    end

    AppMod --> CoreInfra
    AppMod --> DomainFeatures
    DashMod -->|"Reuses findByMonth"| BudMod
    DashMod -->|"Reuses toDto"| TxMod

    classDef core fill:#2d3748,stroke:#f6ad55,color:#e2e8f0
    classDef server fill:#1f3a33,stroke:#68d391,color:#e2e8f0

    class AppMod,ConfigMod,PrismaMod,HealthMod,AuthMod core
    class CatMod,TxMod,BudMod,DashMod server
```


---

## REST Endpoint Cheat Sheet

| Method & Route | Auth Guard | Purpose | Source |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | Runs `SELECT 1` to confirm DB health | [health.controller.ts](../apps/api/src/health/health.controller.ts) |
| `POST /api/auth/register` | Public | Creates user + 6 starter categories in `$transaction` | [auth.controller.ts](../apps/api/src/auth/auth.controller.ts) |
| `POST /api/auth/login` | Public | Verifies bcrypt password and issues JWT | [auth.controller.ts](../apps/api/src/auth/auth.controller.ts) |
| `GET /api/auth/me` | JWT | Returns authenticated `UserProfile` | [auth.controller.ts](../apps/api/src/auth/auth.controller.ts) |
| `GET / POST / PATCH / DELETE /api/categories` | JWT | Manages user categories (`409` on duplicate or in-use delete) | [categories.controller.ts](../apps/api/src/categories/categories.controller.ts) |
| `GET / POST / PATCH / DELETE /api/transactions` | JWT | Paginated filtering (`month`, `type`, `categoryId`, `search`) and CRUD | [transactions.controller.ts](../apps/api/src/transactions/transactions.controller.ts) |
| `GET / PUT / DELETE /api/budgets` | JWT | Upserts monthly expense limits and calculates spent/status | [budgets.controller.ts](../apps/api/src/budgets/budgets.controller.ts) |
| `GET /api/dashboard/summary` | JWT | Computes monthly KPIs, category breakdown, and recent items | [dashboard.controller.ts](../apps/api/src/dashboard/dashboard.controller.ts) |

---

## Prisma Error Translation Table

| Prisma Error Code | Database Cause | HTTP Status Returned | User-Facing Meaning |
| :--- | :--- | :--- | :--- |
| `P2002` | Unique constraint violated | `409 Conflict` | Duplicate email or category name + type |
| `P2025` | Target record missing | `404 Not Found` | Record does not exist |
| `P2003` | Foreign key `RESTRICT` triggered | `409 Conflict` | Cannot delete a category that has existing transactions |

---

**Previous:** [02 — Data Model & Prisma](./02-data-model-and-prisma.md) · **Next:** [04 — Angular Frontend](./04-frontend-angular.md)
