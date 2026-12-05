# 3.2.1 System Flowchart

## 3.2.1.1 Purpose and scope

This flowchart describes the complete control flow of the LIPA BUDGET TRACKER from the moment a visitor opens the site until the session ends. It covers three distinct paths that share one entry point: the **public visitor**, the **administrator**, and the **public feedback submission**.

The diagram is derived from the actual implementation, not from a specification. Every decision diamond corresponds to a real conditional in the codebase, and every process box corresponds to a real page, route handler, or database operation. The mapping is given in Section 3.2.1.5 so the diagram can be checked against the source.

## 3.2.1.2 The diagram

![LIPA Budget Tracker system flowchart](images/flowchart.png)

*Full-resolution image: `images/flowchart.png` (3042 × 3851 px).*

## 3.2.1.3 Symbol legend

The diagram uses standard ANSI/ISO flowchart symbols.

| Symbol | Shape in diagram | Meaning in this system |
|---|---|---|
| **Terminator** | Rounded rectangle / stadium (`([Start])`, `([End])`) | The beginning or end of a path |
| **Process** | Rectangle (`[View Dashboard]`) | An action, page render, or computation |
| **Decision** | Diamond (`{Visitor type?}`) | A branch with two or more labelled exits |
| **Data store** | Cylinder (`[(Query SQLite database)]`) | A read or write against `lipa.db` |
| **Document** | Parallelogram (`[/CSV, Excel or PDF file/]`) | A file produced for the user |
| **Flow line** | Solid arrow | Direction of control |
| **Labelled flow** | Arrow with text (`-->|Yes|`) | The condition that selects that branch |

Two conventions are used for readability. First, `(logical)` relationships are not drawn as foreign keys because they are enforced in application code rather than by the database — this applies to the fiscal-year links described in 3.2.3. Second, the diagram is laid out top-to-bottom (`TD`) so that the public path occupies the left half and the administrative path the right half.

## 3.2.1.4 Narrative walkthrough

### Entry and role selection

Every visitor enters at `START` and lands on the homepage (`HOME`), which is `app/page.tsx`. The homepage is a public server component: it reads aggregate figures from SQLite and renders the hero, the KPI cards, and the summary charts. From there the first decision is `ROLE` — *visitor type?* In practice this is not a prompt the user answers; it is the branch the system takes based on whether the request targets a public route or an `/admin/*` route. The flowchart models it as a decision because it is the single most important fork in the system.

### The public path

A public visitor reaches `PUB`, the set of public pages, and then `SELECT`, where they choose a module. Nine modules are available: Dashboard, Budget Records, Expenditures, Departments, Projects, Analytics & Comparisons, Reports, Financial Documents, and Historical Timeline. Each is a real route in the App Router (`/dashboard`, `/budget-records`, `/expenditures`, `/departments`, `/projects`, `/analytics`, `/reports`, `/documents`, `/timeline`).

Four of those modules — Budget Records, Expenditures, Departments, Projects — converge on `FILTER`, where the visitor applies search and filters. The filter controls are implemented in `components/query-controls.tsx` and accept a fiscal year, a department, a category, a verification status, and an amount range. The filter values are serialised into the URL query string, which means a filtered view can be bookmarked or shared.

Filtered requests reach `QUERY`, a data-store node representing the SQLite read. The query layer is `lib/queries.ts`, which builds parameterised SQL — every user-supplied value is bound, never interpolated, so the filter inputs cannot be used for SQL injection. The result returns to `RESULT` and is rendered as a table.

`CALC` is where the financial arithmetic happens: remaining balance, utilisation rate, and year-over-year growth. These are computed in SQL where possible (aggregate subqueries) and in `lib/calc.ts` where the value depends on several aggregates. The critical rule is that remaining = allocated − spent, and utilisation = spent ÷ allocated × 100 with an explicit guard against a zero denominator. A department with no allocation therefore shows 0.0% rather than an error.

`CHARTS` renders the visual layer through Recharts (`components/charts.tsx`). Then `EXPORT` asks whether the visitor wants a file. If yes, the browser generates a CSV (UTF-8 with BOM, so Excel reads the peso sign correctly), an Excel-compatible `.xls`, or a print-to-PDF view. If no, `MORE` asks whether to continue exploring; a yes loops back to `SELECT`, a no terminates at `END`.

The Analytics, Reports, Documents, Timeline, and Dashboard modules bypass the filter step and query the database directly, which is why they have their own arrows into `QUERY`.

### The administrative path

An administrator branches at `ROLE` to `LOGIN`, the page at `/admin/login`. They submit credentials at `CRED`. Before the credentials are even checked, `LIMIT` consults the rate limiter (`lib/rate-limit.ts`): more than eight failed attempts from one IP within ten minutes produces a `429` response with a `Retry-After` header and the path ends at `BLOCK`. This is a deliberate defence against password guessing and was verified by sending nine bad logins and observing eight `401`s followed by `429`s.

If the limit is not exceeded, `VERIFY` compares the submitted password against the stored bcrypt hash using `bcryptjs`. On failure the user sees a generic error (`FAIL`) and returns to `CRED` — the message deliberately does not reveal whether the email exists, to avoid account enumeration. On success, `SESSION` creates a signed HS256 JWT with `jose`, stores it in an httpOnly, SameSite=Lax cookie named `lipa_session`, and sets an eight-hour expiry.

`AUTH` is the guard that runs on **every subsequent request** to an `/admin/*` route. It is implemented in `app/admin/(dashboard)/layout.tsx`, which reads the cookie, verifies the signature and expiry, and either renders the page or redirects to the login page. This is why the arrow from `DENY` returns to `LOGIN` rather than ending: an expired session simply restarts the login flow.

Once authenticated, the administrator reaches `ADMIN` and then `MANAGE`, the hub of administrative tasks. Five branches leave this hub:

**Record management (`CRUD`).** Creating, editing, or deleting a record in any of eleven entities. Before the write, `VALIDATE` runs the server-side validator in `lib/api-helpers.ts`. This validator is not a formality: it checks required fields, types, email format, enum membership (for example `verification_status` must be one of `verified`, `pending`, `unverified`), foreign-key existence, and numeric ranges. A failure returns HTTP `400` with a per-field error array (`ERR`) and the user is returned to the form. A pass performs the `INSERT`, `UPDATE`, or `DELETE` (`WRITE`), writes an audit entry to `activity_logs` (`LOG`), and refreshes the affected tables (`REFRESH`). Because the public pages read the same database, a change made here is immediately visible on the public site — there is no separate publishing step.

**Backup (`BACKUP`).** Copies `lipa.db` into `data/backups/` with a timestamped filename and records the file in the `backups` table. The copy uses SQLite's own backup mechanism rather than a raw file copy, so it is consistent even while the database is in WAL mode.

**Restore (`RESTORE`).** Replaces the contents of eleven data tables from a chosen backup inside a single transaction. The `users` and `backups` tables are deliberately excluded, so a restore can never lock the administrator out or destroy the audit trail of the restore itself.

**Feedback moderation (`FBMOD`).** Reviews submissions and updates their status, which flows through the same validated write path.

**Account settings (`SETTINGS`).** Changes the administrator's name, email, or password. A password change requires the current password to be supplied and verified before the new hash is written; this was tested and confirmed to reject a wrong current password.

`LOGOUT` is the final decision. A no returns to `MANAGE`; a yes destroys the session cookie (`DESTROY`) and the path ends. After logout, a request to `/admin` returns HTTP `307` to the login page, which was verified with `curl`.

### The feedback path

A public visitor can also choose `FB` from the module selector. `FBVAL` validates that the subject and message are present and within length limits. A failure shows an inline error and returns to the form. A success performs an `INSERT` into the `feedback` table (`FBWRITE`), shows a confirmation (`FBOK`), and ends. This endpoint is public by design — no login is required — which is why it is rate-limited to five submissions per hour per IP.

## 3.2.1.5 Traceability: diagram element to source file

| Diagram element | Source location |
|---|---|
| `HOME` | `app/page.tsx` |
| `PUB`, `SELECT` | `components/app-shell.tsx`, `lib/nav.ts` |
| `DASH` | `app/dashboard/page.tsx` |
| `BR` | `app/budget-records/page.tsx` |
| `EX` | `app/expenditures/page.tsx` |
| `DEPT` | `app/departments/page.tsx` |
| `PROJ` | `app/projects/page.tsx` |
| `ANA` | `app/analytics/page.tsx` |
| `REP` | `app/reports/page.tsx` |
| `DOC` | `app/documents/page.tsx` |
| `TL` | `app/timeline/page.tsx` |
| `FILTER` | `components/query-controls.tsx` |
| `QUERY` | `lib/queries.ts` |
| `CALC` | `lib/calc.ts`, SQL aggregates in `lib/queries.ts` |
| `CHARTS` | `components/charts.tsx` |
| `EXPORT` | `components/query-controls.tsx` (CSV/XLS), `app/globals.css` `@media print` |
| `LOGIN`, `CRED`, `FAIL` | `app/admin/login/page.tsx` |
| `LIMIT`, `BLOCK` | `lib/rate-limit.ts`, `app/api/auth/login/route.ts` |
| `VERIFY`, `SESSION` | `app/api/auth/login/route.ts`, `lib/auth.ts` |
| `AUTH`, `DENY` | `app/admin/(dashboard)/layout.tsx` |
| `ADMIN` | `app/admin/(dashboard)/page.tsx` |
| `CRUD`, `VALIDATE`, `ERR` | `components/admin-crud.tsx`, `lib/api-helpers.ts`, `app/api/[entity]/route.ts` |
| `WRITE`, `LOG` | `lib/db.ts`, `lib/api-helpers.ts` |
| `BACKUP`, `COPY` | `app/api/admin/backup/route.ts`, `components/backup-manager.tsx` |
| `RESTORE`, `TXN` | `app/api/admin/restore/route.ts` |
| `FBMOD` | `app/admin/(dashboard)/feedback/page.tsx` |
| `SETTINGS` | `components/account-settings.tsx`, `app/api/admin/settings/route.ts` |
| `LOGOUT`, `DESTROY` | `app/api/auth/logout/route.ts` |
| `FB`, `FBVAL`, `FBWRITE`, `FBOK` | `app/feedback/page.tsx`, `components/feedback-form.tsx`, `app/api/feedback/route.ts` |

## 3.2.1.6 Mermaid source

The diagram is authored in Mermaid so it can be regenerated or edited as text. Paste this into <https://mermaid.live> to render it, or use the project's `render-diagrams.js` script.

```mermaid
flowchart TD
    START([Start]) --> HOME[Open Lipa Budget Tracker<br/>Homepage]
    HOME --> ROLE{Visitor type?}

    %% ---------- PUBLIC USER ----------
    ROLE -->|Public visitor| PUB[Dashboard / Public Pages]
    PUB --> SELECT{Choose module}
    SELECT --> DASH[View Dashboard<br/>KPIs, charts, yearly summary]
    SELECT --> BR[Browse Budget Records]
    SELECT --> EX[Browse Expenditures]
    SELECT --> DEPT[View Departments]
    SELECT --> PROJ[View Projects]
    SELECT --> ANA[Analytics & Comparisons]
    SELECT --> REP[Reports]
    SELECT --> DOC[Financial Documents]
    SELECT --> TL[Historical Timeline]

    BR --> FILTER[Apply search & filters<br/>year, department, category, status]
    EX --> FILTER
    DEPT --> FILTER
    PROJ --> FILTER
    FILTER --> QUERY[(Query SQLite database)]
    QUERY --> RESULT[Display filtered records]
    RESULT --> CALC[Compute remaining budget,<br/>utilization rate and growth]
    CALC --> CHARTS[Render charts and tables]
    CHARTS --> EXPORT{Export or print?}
    EXPORT -->|Yes| FILE[/CSV, Excel or PDF file/]
    EXPORT -->|No| MORE{Explore more?}
    FILE --> MORE
    MORE -->|Yes| SELECT
    MORE -->|No| END([End])

    ANA --> QUERY
    REP --> QUERY
    DOC --> QUERY
    TL --> QUERY
    DASH --> QUERY

    %% ---------- ADMINISTRATOR ----------
    ROLE -->|Administrator| LOGIN[Open Admin Login page]
    LOGIN --> CRED[Enter email and password]
    CRED --> LIMIT{Too many attempts?}
    LIMIT -->|Yes| BLOCK[Show 429 message<br/>try later]
    BLOCK --> END
    LIMIT -->|No| VERIFY{Credentials valid?}
    VERIFY -->|No| FAIL[Show error message]
    FAIL --> CRED
    VERIFY -->|Yes| SESSION[Create signed JWT session cookie]
    SESSION --> AUTH{Session valid on<br/>each request?}
    AUTH -->|No| DENY[Redirect to login / 401]
    DENY --> LOGIN
    AUTH -->|Yes| ADMIN[Admin Dashboard]
    ADMIN --> MANAGE{Select management task}

    MANAGE --> CRUD[Create / Edit / Delete record]
    CRUD --> VALIDATE{Server-side validation<br/>passes?}
    VALIDATE -->|No| ERR[Return 400 with field errors]
    ERR --> CRUD
    VALIDATE -->|Yes| WRITE[(INSERT / UPDATE / DELETE<br/>in SQLite)]
    WRITE --> LOG[Write entry to activity_logs]
    LOG --> REFRESH[Refresh tables and public pages]
    REFRESH --> MANAGE

    MANAGE --> BACKUP[Create database backup]
    BACKUP --> COPY[(Copy lipa.db to<br/>data/backups/)]
    COPY --> LOG

    MANAGE --> RESTORE[Restore from backup]
    RESTORE --> TXN[(Transaction: replace table rows)]
    TXN --> LOG

    MANAGE --> FBMOD[Review and update feedback status]
    FBMOD --> WRITE

    MANAGE --> SETTINGS[Update profile / password]
    SETTINGS --> WRITE

    MANAGE --> LOGOUT{Log out?}
    LOGOUT -->|No| MANAGE
    LOGOUT -->|Yes| DESTROY[Destroy session cookie]
    DESTROY --> END

    %% ---------- PUBLIC FEEDBACK ----------
    SELECT --> FB[Submit Feedback]
    FB --> FBVAL{Subject and message valid?}
    FBVAL -->|No| FBFIX[Show validation error]
    FBFIX --> FB
    FBVAL -->|Yes| FBWRITE[(INSERT into feedback)]
    FBWRITE --> FBOK[Show success confirmation]
    FBOK --> END
```

## 3.2.1.7 Notes on what the diagram does not show

Three details are intentionally omitted to keep the diagram readable:

1. **Error handling for unexpected failures.** Every API route wraps its body in `try/catch` and returns HTTP `500` with a generic message on an unexpected exception. Drawing a `500` branch from every process box would triple the diagram's size without adding understanding.
2. **The theme toggle and responsive drawer.** These are client-side UI state changes with no server interaction, so they do not belong in a system control-flow diagram.
3. **The eight-hour session refresh.** The JWT is not silently renewed; when it expires the user is redirected to login. This is represented by the `AUTH → DENY → LOGIN` loop.

The diagram therefore shows every path that touches data or authentication, and omits only presentation-level state.

---

**Related documents:** `03-DATABASE-DOCUMENTATION.md` (tables behind the data-store nodes), `08-CHAPTER-3.2.2-PSEUDOCODE.md` (the same processes in pseudocode), `10-CHAPTER-3.2.4-UML-USECASE.md` (the same functionality as use cases).
