# 3.2.4 UML Use Case Diagram

## 3.2.4.1 Scope

This use case model describes the behaviour of the LIPA BUDGET TRACKER as it is actually implemented. It contains two actors, a system boundary, **twelve public use cases**, and **fourteen administrative use cases** — twenty-six in total.

Every use case listed corresponds to a route, page, or API endpoint that exists in the codebase and was exercised during testing. Nothing is included on the strength of a proposal alone. Where a proposed capability is only partially realised, the use case is still listed (because the function exists) but the limitation is recorded in Section 3.2.4.6.

## 3.2.4.2 The diagram

![LIPA Budget Tracker UML use case diagram](images/usecase.png)

*Full-resolution image: `images/usecase.png` (1422 × 2538 px).*

## 3.2.4.3 Actors

| Actor | Type | Description | Authentication |
|---|---|---|---|
| **Public User** | Primary, human | Any visitor — a citizen, a council member, a student, a journalist — who opens the site to inspect budget information. Has no account and no stored identity. | None |
| **Administrator** | Primary, human | The city budget officer or staff member who maintains the records. Authenticates with an email and password and receives an eight-hour session. | Required for all administrative use cases |

**On actor generalisation.** In strict UML, an Administrator is also a person who can browse public pages, so a generalisation arrow (`Administrator ─▷ Public User`) would be defensible. The diagram draws them as two independent actors connected to their own use cases instead, because the two roles are authenticated through completely different mechanisms and the administrative surface is a separate route tree (`/admin/*`). The generalisation is noted here rather than drawn, to keep the diagram readable. In practice an administrator *can* use every public use case — the public pages do not check for a session and do not behave differently for a logged-in user.

**On secondary actors.** The database (`lipa.db`) and the file system (`data/backups/`) participate in many use cases but are internal components, not actors. UML reserves the actor symbol for external entities that interact with the system boundary; drawing the database as an actor would misrepresent the architecture, which is a single-tier application where the database is embedded in the process.

## 3.2.4.4 Public User use cases

| ID | Use case | Description | Route / implementation |
|---|---|---|---|
| **U1** | Browse Homepage | View the landing page with the hero, headline statistics, and entry points to every module. | `/` — `app/page.tsx` |
| **U2** | View Public Dashboard | View KPI cards (total budget, total spent, remaining, utilisation), per-department breakdown, and summary charts for a selected fiscal year. | `/dashboard` — `app/dashboard/page.tsx` |
| **U3** | View Budget Records | Browse the table of budget allocations with department, category, amount, source, and verification status. | `/budget-records` — `app/budget-records/page.tsx` |
| **U4** | View Expenditures | Browse the table of actual spending with department, category, project, amount, and date. | `/expenditures` — `app/expenditures/page.tsx` |
| **U5** | View Departments | View each department with its code, head, and aggregated allocation and spending. | `/departments` — `app/departments/page.tsx` |
| **U6** | View Projects | View projects with their allocation, cached spend, status, and timeline. | `/projects` — `app/projects/page.tsx` |
| **U7** | View Analytics & Comparisons | View trend charts, category distribution, and a side-by-side comparison of two fiscal years. | `/analytics` — `app/analytics/page.tsx`, `components/comparison-tool.tsx` |
| **U8** | View Historical Timeline | View the budget calendar as a chronological list of key dates. | `/timeline` — `app/timeline/page.tsx` |
| **U9** | View Financial Documents | View the register of supporting documents with title, type, year, and link. | `/documents` — `app/documents/page.tsx` |
| **U10** | Generate & Export Reports | Select a report type and year, preview the summary, and export to CSV, Excel, or print/PDF. | `/reports` — `app/reports/page.tsx`, `components/query-controls.tsx` |
| **U11** | Search & Filter Records | Narrow any record table by fiscal year, department, category, verification status, amount range, and free text; sort and paginate the result. | `components/query-controls.tsx`, `lib/queries.ts` |
| **U12** | Submit Feedback | Send a message to the administrator with an optional name, email, and subject. | `/feedback` — `app/feedback/page.tsx`, `app/api/feedback/route.ts` |

## 3.2.4.5 Administrator use cases

| ID | Use case | Description | Route / implementation |
|---|---|---|---|
| **A1** | Log In | Authenticate with email and password; receive a signed session cookie. Rate-limited to eight attempts per ten minutes. | `/admin/login` — `app/api/auth/login/route.ts` |
| **A2** | View Admin Dashboard | View administrative overview: record counts, recent activity, and quick links to each management area. | `/admin` — `app/admin/(dashboard)/page.tsx` |
| **A3** | Manage Budget Records | Create, edit, and delete budget allocations with full server-side validation. | `/admin/budget-records` — `components/admin-crud.tsx` |
| **A4** | Manage Expenditures | Create, edit, and delete spending records; receive an overspend warning when applicable. | `/admin/expenditures` |
| **A5** | Manage Departments | Create, edit, and delete departments. Deletion cascades to that department's budget and expenditure records. | `/admin/departments` |
| **A6** | Manage Projects | Create, edit, and delete projects with allocation, status, and dates. | `/admin/projects` |
| **A7** | Manage Categories | Create, edit, and delete expenditure categories, including the chart colour. | `/admin/categories` |
| **A8** | Manage Financial Documents | Register, edit, and remove document metadata and links. | `/admin/documents` |
| **A9** | Manage Saved Reports | Save, review, and delete report definitions. | `/admin/reports` |
| **A10** | Manage Feedback | Review submitted feedback and update its status (`new` → `read` → `resolved`). | `/admin/feedback` |
| **A11** | View Activity Logs | Review the audit trail of every create, update, delete, login, backup, and restore. | `/admin/logs` |
| **A12** | Back Up Database | Create a timestamped, consistent copy of the database in `data/backups/` and register it. | `/admin/backups` — `app/api/admin/backup/route.ts` |
| **A13** | Restore Database | Replace the eleven data tables from a chosen backup inside a transaction. `users` and `backups` are excluded. | `/admin/backups` — `app/api/admin/restore/route.ts` |
| **A14** | Manage Account Settings | Change the administrator's name, email, or password; a password change requires the current password. | `/admin/settings` — `components/account-settings.tsx` |

## 3.2.4.6 Relationships

### Include relationships

An `«include»` relationship means the base use case **always** executes the included one; it is not optional. The diagram shows these as dashed arrows labelled `include`.

| Base use case | Included use case | Why |
|---|---|---|
| U3 View Budget Records | U11 Search & Filter | The table cannot be rendered without applying the (possibly empty) filter set |
| U4 View Expenditures | U11 Search & Filter | Same |
| U10 Generate & Export Reports | U3 View Budget Records | A report is a projection of the record data |
| A3 – A14 (all administrative use cases) | A1 Log In | Every administrative route is guarded by `RequireAdmin`; without a valid session the request is redirected |

The last row is the most important structural fact in the model: **authentication is not an optional step before administration, it is a precondition of every administrative use case.** That is why the diagram draws twelve separate `include` arrows into `A1` rather than a single arrow from a package.

### Extend relationships

No `«extend»` relationships are drawn, because no use case in this system has optional, conditionally-triggered behaviour that would warrant one. The overspend warning in A4 is not an extension — it is part of the normal flow of saving an expenditure and is returned in the same response. Adding an artificial `«extend»` for it would misrepresent the implementation.

### Generalisation

No use case generalisation is drawn. The closest candidate would be a generic "Manage Entity" parent for A3–A9, since they share one generic CRUD component (`components/admin-crud.tsx`) and one route handler (`app/api/[entity]/route.ts`). This is a genuine implementation-level generalisation, but UML use case generalisation describes substitutable *behaviour*, and these use cases differ in their fields and validation rules. Keeping them separate is more accurate to what the user experiences.

## 3.2.4.7 Use case narratives (selected)

Full narratives for all twenty-six use cases would be repetitive. The four below show the pattern; the rest follow the same structure.

### U2 — View Public Dashboard

- **Actor:** Public User
- **Precondition:** None. The page is public.
- **Trigger:** The user selects "Dashboard" from the navigation, or opens `/dashboard`.
- **Main flow:**
  1. The system reads the requested fiscal year from the URL, defaulting to the current year.
  2. The system queries total allocation and total spending for that year.
  3. The system computes remaining balance and utilisation rate.
  4. The system queries the per-department breakdown, the monthly spending series, and the category distribution.
  5. The system renders the KPI cards, the department table, and the charts.
- **Alternative flow:** If the year has no records, the cards show ₱0.00 and 0.0% and the charts show an empty state rather than an error.
- **Postcondition:** None; the operation is read-only.

### A1 — Log In

- **Actor:** Administrator
- **Precondition:** An administrator account exists in `users`.
- **Trigger:** The user submits the login form.
- **Main flow:**
  1. The system checks the rate limiter for the client IP.
  2. The system looks up the account by email.
  3. The system verifies the password against the bcrypt hash.
  4. The system issues a signed JWT and sets it as an httpOnly cookie.
  5. The system redirects to `/admin`.
- **Alternative flows:**
  - **A1a** — More than eight attempts in ten minutes: the system returns HTTP 429 with a retry delay and the flow ends.
  - **A1b** — Unknown email or wrong password: the system returns a single generic error and the flow returns to the form.
- **Postcondition:** A valid session cookie exists for eight hours.

### A3 — Manage Budget Records

- **Actor:** Administrator
- **Precondition:** The administrator is authenticated (A1).
- **Trigger:** The administrator opens `/admin/budget-records` and chooses to create, edit, or delete.
- **Main flow:**
  1. The system lists existing records with search and pagination.
  2. The administrator opens a form and submits values.
  3. The system validates every field: year range, non-negative amount, department existence, category existence, status enumeration, description length.
  4. The system writes the change and an audit entry in one transaction.
  5. The system refreshes the list.
- **Alternative flows:**
  - **A3a** — Validation fails: the system returns HTTP 400 with per-field messages and the form is redisplayed with the entered values.
  - **A3b** — The record was deleted by another session: the system returns HTTP 404.
- **Postcondition:** The record is created, updated, or removed, and the public pages reflect the change immediately.

### A13 — Restore Database

- **Actor:** Administrator
- **Precondition:** The administrator is authenticated and at least one backup file exists.
- **Trigger:** The administrator selects a backup and confirms the restore.
- **Main flow:**
  1. The system verifies the file exists and is a readable SQLite database containing the expected tables.
  2. The system opens a transaction and disables foreign-key checks.
  3. The system deletes existing rows from eleven data tables in reverse dependency order.
  4. The system inserts the backup rows in forward dependency order.
  5. The system re-enables foreign keys, commits, and logs the action.
- **Alternative flows:**
  - **A13a** — The file is missing: HTTP 404.
  - **A13b** — The file is not a valid LIPA backup: HTTP 400 and no data is changed.
  - **A13c** — An insert fails mid-way: the transaction rolls back and the database is unchanged.
- **Postcondition:** Data tables match the backup; `users` and `backups` are untouched, so the administrator remains able to log in.

## 3.2.4.8 Implemented versus proposed

All twenty-six use cases are implemented and reachable. Two carry a limitation at the interface level:

| Use case | Status | Limitation |
|---|---|---|
| U8 View Historical Timeline | ✅ Implemented, ⚠️ limited | Data and a chronological list exist; there is no month-grid calendar view. The use case is "view the timeline", not "view a calendar grid". |
| U9 View Financial Documents | ✅ Implemented, ⚠️ limited | Metadata and links are displayed; documents open in a new tab rather than in an embedded viewer. |

Everything else — including the less obvious cases such as A9 (saved reports), A11 (activity logs), A12/A13 (backup and restore), and A14 (account settings) — is fully functional and was exercised during testing.

**Use cases deliberately excluded.** The following appear in some budget-system proposals but are **not** in this implementation, so they are not drawn:

- Public user registration or login (the public side is anonymous by design).
- Multi-role administration (the `role` column exists but only `admin` is used; there is no permission matrix).
- Approval workflows (no draft → review → approved state machine on records).
- File upload of document binaries (only metadata and URLs are stored).
- Email notifications (no mail transport is configured).
- Audit log export (logs are viewable but not exportable).
- Password reset by email (a password can be changed from settings, but there is no forgotten-password flow).

Including any of these in the diagram would claim functionality the system does not have.

## 3.2.4.9 Mermaid source

```mermaid
flowchart LR
    PU["👤 Public User"]
    AD["🛡️ Administrator"]

    subgraph SYS["Lipa Budget Tracker System"]
        direction TB
        U1([Browse Homepage])
        U2([View Public Dashboard])
        U3([View Budget Records])
        U4([View Expenditures])
        U5([View Departments])
        U6([View Projects])
        U7([View Analytics & Comparisons])
        U8([View Historical Timeline])
        U9([View Financial Documents])
        U10([Generate & Export Reports])
        U11([Search & Filter Records])
        U12([Submit Feedback])

        A1([Log In])
        A2([View Admin Dashboard])
        A3([Manage Budget Records])
        A4([Manage Expenditures])
        A5([Manage Departments])
        A6([Manage Projects])
        A7([Manage Categories])
        A8([Manage Financial Documents])
        A9([Manage Saved Reports])
        A10([Manage Feedback])
        A11([View Activity Logs])
        A12([Back Up Database])
        A13([Restore Database])
        A14([Manage Account Settings])
    end

    PU --> U1
    PU --> U2
    PU --> U3
    PU --> U4
    PU --> U5
    PU --> U6
    PU --> U7
    PU --> U8
    PU --> U9
    PU --> U10
    PU --> U11
    PU --> U12

    AD --> A1
    AD --> A2
    AD --> A3
    AD --> A4
    AD --> A5
    AD --> A6
    AD --> A7
    AD --> A8
    AD --> A9
    AD --> A10
    AD --> A11
    AD --> A12
    AD --> A13
    AD --> A14

    U3 -.->|include| U11
    U4 -.->|include| U11
    U10 -.->|include| U3
    A3 -.->|include| A1
    A4 -.->|include| A1
    A5 -.->|include| A1
    A6 -.->|include| A1
    A7 -.->|include| A1
    A8 -.->|include| A1
    A9 -.->|include| A1
    A10 -.->|include| A1
    A11 -.->|include| A1
    A12 -.->|include| A1
    A13 -.->|include| A1
    A14 -.->|include| A1
```

**A note on notation.** Strict UML use case diagrams use ellipses for use cases, stick figures for actors, a rectangle for the system boundary, solid lines for associations, and dashed arrows labelled `«include»`. Mermaid's `flowchart` syntax cannot draw true ellipses or stick figures, so this source approximates them: stadium shapes (`([...])`) stand in for ellipses, emoji-labelled rectangles for actors, a `subgraph` for the boundary, and `-.->|include|` for the dashed include arrow. The rendered image is faithful to the *content* of the model; if a strictly conforming UML rendering is required for submission, the same content can be transcribed into PlantUML, which does support native use case syntax:

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

actor "Public User" as PU
actor "Administrator" as AD

rectangle "Lipa Budget Tracker System" {
  usecase "Browse Homepage" as U1
  usecase "View Public Dashboard" as U2
  usecase "View Budget Records" as U3
  usecase "View Expenditures" as U4
  usecase "View Departments" as U5
  usecase "View Projects" as U6
  usecase "View Analytics & Comparisons" as U7
  usecase "View Historical Timeline" as U8
  usecase "View Financial Documents" as U9
  usecase "Generate & Export Reports" as U10
  usecase "Search & Filter Records" as U11
  usecase "Submit Feedback" as U12

  usecase "Log In" as A1
  usecase "View Admin Dashboard" as A2
  usecase "Manage Budget Records" as A3
  usecase "Manage Expenditures" as A4
  usecase "Manage Departments" as A5
  usecase "Manage Projects" as A6
  usecase "Manage Categories" as A7
  usecase "Manage Financial Documents" as A8
  usecase "Manage Saved Reports" as A9
  usecase "Manage Feedback" as A10
  usecase "View Activity Logs" as A11
  usecase "Back Up Database" as A12
  usecase "Restore Database" as A13
  usecase "Manage Account Settings" as A14
}

PU --> U1
PU --> U2
PU --> U3
PU --> U4
PU --> U5
PU --> U6
PU --> U7
PU --> U8
PU --> U9
PU --> U10
PU --> U11
PU --> U12

AD --> A1
AD --> A2
AD --> A3
AD --> A4
AD --> A5
AD --> A6
AD --> A7
AD --> A8
AD --> A9
AD --> A10
AD --> A11
AD --> A12
AD --> A13
AD --> A14

U3 ..> U11 : <<include>>
U4 ..> U11 : <<include>>
U10 ..> U3 : <<include>>
A3 ..> A1 : <<include>>
A4 ..> A1 : <<include>>
A5 ..> A1 : <<include>>
A6 ..> A1 : <<include>>
A7 ..> A1 : <<include>>
A8 ..> A1 : <<include>>
A9 ..> A1 : <<include>>
A10 ..> A1 : <<include>>
A11 ..> A1 : <<include>>
A12 ..> A1 : <<include>>
A13 ..> A1 : <<include>>
A14 ..> A1 : <<include>>

@enduml
```

Paste the PlantUML block into <https://www.plantuml.com/plantuml/uml/> for a strictly conforming rendering with ellipses and stick figures.

---

**Related documents:** `07-CHAPTER-3.2.1-FLOWCHART.md` (the same behaviour as control flow), `02-FEATURE-AUDIT-40.md` (feature-level status), `11-TESTING-REPORT.md` (evidence each use case works).
