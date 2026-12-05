# 04 — Angular 19 Frontend & Plain Modern CSS

The Angular SPA lives in [apps/web/src/app](../apps/web/src/app/app.routes.ts). It uses **standalone components** (no NgModules), **Angular Signals** for reactive state, **functional guards/interceptors**, and **plain modern CSS** with zero CSS framework overhead.

---

## Routing, Guards, and Lazy-Loaded Feature Tree

Each feature page is lazy-loaded on demand so the initial bundle stays small (`login`, `register`, `dashboard`, `transactions`, `budgets`, `categories`).


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    Router["Angular Router"]
    GuestG["guestGuard<br/>(Redirects authenticated users to /dashboard)"]
    AuthG["authGuard<br/>(Restores JWT via /api/auth/me or redirects to /login)"]
    LoginC["LoginComponent<br/>(/login)"]
    RegC["RegisterComponent<br/>(/register)"]
    ShellC["AppShellComponent<br/>(Sidebar + Active Month Picker)"]
    DashC["DashboardComponent<br/>(/dashboard)"]
    TxC["TransactionsComponent<br/>(/transactions)"]
    BudC["BudgetsComponent<br/>(/budgets)"]
    CatC["CategoriesComponent<br/>(/categories)"]

    Router --> GuestG
    GuestG --> LoginC
    GuestG --> RegC

    Router --> AuthG
    AuthG --> ShellC
    ShellC --> DashC
    ShellC --> TxC
    ShellC --> BudC
    ShellC --> CatC

    classDef guard fill:#2d3748,stroke:#f6ad55,color:#e2e8f0
    classDef client fill:#1e293b,stroke:#63b3ed,color:#e2e8f0

    class Router,GuestG,AuthG guard
    class LoginC,RegC,ShellC,DashC,TxC,BudC,CatC client
```


---

## Angular Signals Reactive Data Flow

Changing the **Active month** picker in the top bar updates one shared Signal in [month-state.service.ts](../apps/web/src/app/core/services/month-state.service.ts). Each active page reacts automatically via Angular `effect()` and fetches fresh data from [api.service.ts](../apps/web/src/app/core/services/api.service.ts).


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    Topbar["AppShell Topbar<br/>(input type=month)"]
    MonthSig["MonthStateService<br/>(selectedMonth Signal)"]
    DashEff["Dashboard effect()"]
    TxEff["Transactions effect()"]
    BudEff["Budgets effect()"]
    ApiSvc["ApiService<br/>(Typed HttpClient calls)"]

    Topbar -->|"setMonth(YYYY-MM)"| MonthSig
    MonthSig --> DashEff
    MonthSig --> TxEff
    MonthSig --> BudEff
    DashEff -->|"GET /api/dashboard/summary"| ApiSvc
    TxEff -->|"GET /api/transactions"| ApiSvc
    BudEff -->|"GET /api/budgets"| ApiSvc

    classDef ui fill:#1e293b,stroke:#63b3ed,color:#e2e8f0
    classDef sig fill:#2d3748,stroke:#f6ad55,color:#e2e8f0
    classDef api fill:#1f3a33,stroke:#68d391,color:#e2e8f0

    class Topbar,DashEff,TxEff,BudEff ui
    class MonthSig sig
    class ApiSvc api
```


---

## HTTP JWT Interceptor Pipeline

Every outgoing `HttpClient` request passes through [jwt.interceptor.ts](../apps/web/src/app/core/interceptors/jwt.interceptor.ts):


```mermaid
%%{init: {'theme': 'dark'}}%%
flowchart TB
    Call["Angular ApiService Call<br/>(/api/*)"] --> Check["jwtInterceptor<br/>(Reads token from localStorage)"]
    Check -->|"Attaches Bearer Token"| Nest["NestJS Backend"]
    Nest -->|"2xx JSON"| UI["Component Updates Signals"]
    Nest -->|"401 Unauthorized<br/>(non-auth route)"| Logout["auth.logout()<br/>Clears token -> /login"]

    classDef client fill:#1e293b,stroke:#63b3ed,color:#e2e8f0
    classDef server fill:#1f3a33,stroke:#68d391,color:#e2e8f0
    classDef err fill:#4a2525,stroke:#fc8181,color:#e2e8f0

    class Call,Check,UI client
    class Nest server
    class Logout err
```


---

## Plain Modern CSS Design System

Global design tokens and reusable layout primitives live in [styles.css](../apps/web/src/styles.css):
- **Design Tokens (`:root`):** Semantic variables for surfaces (`--bg-canvas`, `--bg-surface`), ink (`--text-primary`, `--text-secondary`), brand (`--brand`), and financial states (`--income`, `--expense`, `--warning`).
- **Native `<dialog>` Modals:** Transactions add/edit and delete confirmation use `<dialog>` with `showModal()` and `overscroll-behavior: contain` on `:modal` and `::backdrop`—giving native `Esc` dismissal, inert background, and focus restoration without third-party modal libraries.
- **Accessible Forms & Tables:** Explicit `<label for="...">` stacking, `:user-invalid` + `aria-invalid`, `<search>` filter landmarks, and `@container`-aware `.table-wrapper` regions with sticky `<thead>` headers.

---

**Previous:** [03 — NestJS Backend](./03-backend-nestjs.md) · **Next:** [05 — End-to-End Flows](./05-end-to-end-flows.md)
