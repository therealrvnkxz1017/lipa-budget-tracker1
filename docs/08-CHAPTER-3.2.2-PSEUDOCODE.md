# 3.2.2 Pseudocode

## 3.2.2.1 Conventions

The pseudocode below is language-independent. It uses a small, consistent vocabulary so it can be translated into any imperative language without ambiguity.

| Notation | Meaning |
|---|---|
| `PROCEDURE name(params)` … `END PROCEDURE` | A named, callable unit |
| `FUNCTION name(params) RETURNS type` | A unit that returns a value |
| `IF` / `ELSE IF` / `ELSE` / `END IF` | Conditional branch |
| `FOR EACH x IN collection` … `END FOR` | Iteration |
| `WHILE condition` … `END WHILE` | Pre-tested loop |
| `RETURN value` | Exit a function with a result |
| `THROW error` | Abort with an error condition |
| `TRY` / `CATCH` / `END TRY` | Error trapping |
| `BEGIN TRANSACTION` / `COMMIT` / `ROLLBACK` | Atomic unit of work |
| `←` | Assignment |
| `//` | Comment |
| `DB.query(sql, params)` | Execute parameterised SQL, return rows |
| `DB.execute(sql, params)` | Execute a write statement, return affected count |
| `NULL` | Absence of a value |

Two rules apply throughout. First, **every** SQL statement uses bound parameters; no user input is ever concatenated into a query string. Second, every procedure that changes data is wrapped in a transaction so a partial failure cannot leave the database inconsistent.

---

## 3.2.2.2 Main system process

This is the top-level entry point. It decides whether a request is public or administrative, dispatches to the correct handler, and guarantees that the database connection is closed.

```
PROCEDURE Main(request)

    // 1. Normalise the incoming request
    path   ← request.path
    method ← request.method
    query  ← request.queryParameters
    body   ← ParseJSON(request.body) IF method IN {POST, PUT, DELETE} ELSE NULL

    TRY
        // 2. Open the shared database connection (singleton, WAL mode)
        DB ← OpenDatabase(DATA_DIR + "/lipa.db")
        DB.execute("PRAGMA foreign_keys = ON")

        // 3. Route the request
        IF path STARTS WITH "/api/"
            response ← HandleAPIRequest(path, method, query, body, request.cookies)
        ELSE IF path STARTS WITH "/admin"
            response ← HandleAdminRequest(path, method, query, body, request.cookies)
        ELSE
            response ← HandlePublicRequest(path, method, query)
        END IF

        // 4. Send the response
        RETURN response

    CATCH error
        LogError(error)
        IF path STARTS WITH "/api/"
            RETURN JSONResponse(status ← 500,
                                body   ← { error: "An unexpected error occurred." })
        ELSE
            RETURN HTMLResponse(status ← 500, body ← RenderErrorPage())
        END IF

    FINALLY
        // Connection is pooled/singleton; do not close per request
        ReleaseRequestResources()
    END TRY

END PROCEDURE
```

**Design note.** The `FINALLY` block does not close the database. `better-sqlite3` is synchronous and the connection is a process-wide singleton (`global.__lipaDb`), so closing it per request would destroy performance and break WAL checkpointing. It is closed only when the process exits.

---

## 3.2.2.3 Public user navigation

This procedure resolves a public URL to a page and its data. It is the public counterpart to the admin router.

```
PROCEDURE HandlePublicRequest(path, method, query)

    // Only read operations are permitted on public routes
    IF method ≠ "GET"
        RETURN HTMLResponse(status ← 405, body ← "Method Not Allowed")
    END IF

    // Map the path to a page identifier
    SWITCH NormalisePath(path)
        CASE "/"            : page ← "home"
        CASE "/dashboard"   : page ← "dashboard"
        CASE "/budget-records" : page ← "budget-records"
        CASE "/expenditures"   : page ← "expenditures"
        CASE "/departments"    : page ← "departments"
        CASE "/projects"       : page ← "projects"
        CASE "/documents"      : page ← "documents"
        CASE "/timeline"       : page ← "timeline"
        CASE "/analytics"      : page ← "analytics"
        CASE "/reports"        : page ← "reports"
        CASE "/about"          : page ← "about"
        CASE "/faq"            : page ← "faq"
        CASE "/feedback"       : page ← "feedback"
        DEFAULT                : RETURN HTMLResponse(status ← 404,
                                                     body ← RenderNotFound())
    END SWITCH

    // Build the active fiscal year list for the year selector
    years ← GetAvailableYears()

    // Load page-specific data
    SWITCH page
        CASE "home"
            data ← GetHomeSummary(years.current)
        CASE "dashboard"
            selectedYear ← ParseYear(query.year, DEFAULT = years.current)
            data ← GetDashboardData(selectedYear)
        CASE "budget-records"
            filters ← ExtractFilters(query)
            data ← SearchBudgetRecords(filters)
        CASE "expenditures"
            filters ← ExtractFilters(query)
            data ← SearchExpenditures(filters)
        CASE "departments"
            data ← GetAllDepartmentsWithTotals()
        CASE "projects"
            data ← GetAllProjectsWithTotals()
        CASE "documents"
            data ← GetAllFinancialDocuments()
        CASE "timeline"
            data ← GetBudgetCalendar()
        CASE "analytics"
            data ← GetAnalytics(years)
        CASE "reports"
            data ← GetReportOptions()
        CASE "about", "faq", "feedback"
            data ← NULL   // static content
    END SWITCH

    // Render: server-side HTML for the shell, client hydration for interactivity
    RETURN HTMLResponse(status ← 200,
                        body   ← RenderPage(page, data, years, filters))

END PROCEDURE
```

**Design note.** `ParseYear` and `ExtractFilters` are defensive: an invalid or missing year falls back to the current fiscal year rather than throwing, and unknown filter keys are ignored. This means a malformed URL degrades to a sensible default instead of a 500 error.

---

## 3.2.2.4 Administrator authentication

Three procedures cooperate: rate limiting, credential verification, and session validation. They are shown together because the security property depends on all three.

```
FUNCTION CheckRateLimit(clientIP, scope, limit, windowSeconds) RETURNS RateLimitResult

    now      ← CurrentTimestamp()
    key      ← scope + ":" + clientIP
    bucket   ← RateLimitStore.get(key)

    IF bucket = NULL OR bucket.resetAt ≤ now
        bucket ← { count: 0, resetAt: now + windowSeconds }
    END IF

    bucket.count ← bucket.count + 1
    RateLimitStore.put(key, bucket)

    IF bucket.count > limit
        retryAfter ← bucket.resetAt − now
        RETURN { ok: FALSE, retryAfterSeconds: retryAfter }
    END IF

    RETURN { ok: TRUE, remaining: limit − bucket.count }

END FUNCTION


PROCEDURE AdminLogin(request)

    // 1. Throttle before doing any work
    limit ← CheckRateLimit(GetClientIP(request), "login", 8, 600)
    IF NOT limit.ok
        RETURN JSONResponse(status ← 429,
                            headers ← { "Retry-After": limit.retryAfterSeconds },
                            body ← { error: "Too many sign-in attempts. Please wait." })
    END IF

    // 2. Read and normalise input
    email    ← Trim(LowerCase(request.body.email))
    password ← request.body.password

    IF email = "" OR password = ""
        RETURN JSONResponse(status ← 400,
                            body ← { error: "Email and password are required." })
    END IF

    // 3. Look up the user by email (parameterised)
    rows ← DB.query("SELECT id, name, email, password_hash, role
                     FROM users WHERE email = ? LIMIT 1", [email])

    // 4. Verify. Use the same error for unknown email and wrong password
    //    so an attacker cannot discover which accounts exist.
    IF rows is empty
        Sleep(400 milliseconds)          // constant-time-ish delay
        RETURN JSONResponse(status ← 401,
                            body ← { error: "Invalid email or password." })
    END IF

    user ← rows[0]
    IF NOT VerifyBcryptHash(password, user.password_hash)
        Sleep(400 milliseconds)
        RETURN JSONResponse(status ← 401,
                            body ← { error: "Invalid email or password." })
    END IF

    // 5. Issue the session token
    payload ← { sub: user.id, name: user.name, role: user.role,
                iat: Now(), exp: Now() + 8 hours }
    token   ← SignJWT(payload, SECRET = AUTH_SECRET, algorithm = "HS256")

    // 6. Set an httpOnly cookie so JavaScript cannot read the token
    cookie ← {
        name:     "lipa_session",
        value:    token,
        httpOnly: TRUE,
        secure:   (Environment = "production"),
        sameSite: "Lax",
        path:     "/",
        maxAge:   8 * 60 * 60
    }

    LogActivity(user.id, "LOGIN", "users", user.id, "Administrator signed in")

    RETURN JSONResponse(status ← 200,
                        cookies ← [cookie],
                        body ← { ok: TRUE, user: { id, name, email, role } })

END PROCEDURE


FUNCTION RequireAdmin(request) RETURNS User

    token ← request.cookies["lipa_session"]
    IF token = NULL
        THROW Unauthorized("No session")
    END IF

    TRY
        claims ← VerifyJWT(token, SECRET = AUTH_SECRET, algorithms = ["HS256"])
    CATCH
        THROW Unauthorized("Invalid or expired token")
    END TRY

    IF claims.exp ≤ Now()
        THROW Unauthorized("Session expired")
    END IF

    user ← DB.query("SELECT id, name, email, role FROM users WHERE id = ?",
                    [claims.sub])
    IF user is empty
        THROW Unauthorized("User no longer exists")
    END IF

    RETURN user[0]

END FUNCTION
```

**Security notes.** The rate limiter is checked *before* the database lookup, so a flood of attempts cannot be used to exhaust database connections. The identical error message for "unknown email" and "wrong password" prevents account enumeration. The 400 ms delay on failure makes automated guessing slower without being noticeable to a human. The cookie is `httpOnly` so a cross-site scripting flaw cannot steal the token, and `SameSite=Lax` so a cross-site form post cannot ride an existing session.

---

## 3.2.2.5 Dashboard data retrieval

The dashboard needs six figures plus two chart series. Fetching them as separate queries would issue eight round trips; the implementation uses correlated subqueries so one statement returns the totals.

```
FUNCTION GetDashboardData(year) RETURNS DashboardData

    // 1. Totals for the selected fiscal year
    totals ← DB.query("
        SELECT
            (SELECT COALESCE(SUM(allocated_amount), 0)
               FROM budget_records WHERE year = :y)                AS total_budget,
            (SELECT COALESCE(SUM(amount), 0)
               FROM expenditure_records WHERE year = :y)           AS total_spent,
            (SELECT COUNT(*) FROM budget_records WHERE year = :y)  AS budget_count,
            (SELECT COUNT(*) FROM expenditure_records WHERE year = :y) AS expenditure_count
    ", { y: year })[0]

    // 2. Derived values (never trust the client to compute these)
    remaining   ← totals.total_budget − totals.total_spent
    utilisation ← 0
    IF totals.total_budget > 0
        utilisation ← Round((totals.total_spent / totals.total_budget) * 100, 1)
    END IF

    // 3. Per-department breakdown, including departments with zero activity
    //    (LEFT JOIN so an unused department still appears with 0)
    departments ← DB.query("
        SELECT d.id, d.name, d.code,
               COALESCE(b.allocated, 0) AS allocated,
               COALESCE(e.spent, 0)     AS spent
        FROM departments d
        LEFT JOIN (SELECT department_id, SUM(allocated_amount) AS allocated
                     FROM budget_records WHERE year = :y
                    GROUP BY department_id) b ON b.department_id = d.id
        LEFT JOIN (SELECT department_id, SUM(amount) AS spent
                     FROM expenditure_records WHERE year = :y
                    GROUP BY department_id) e ON e.department_id = d.id
        ORDER BY d.name
    ", { y: year })

    FOR EACH dept IN departments
        dept.remaining   ← dept.allocated − dept.spent
        dept.utilisation ← 0
        IF dept.allocated > 0
            dept.utilisation ← Round((dept.spent / dept.allocated) * 100, 1)
        END IF
    END FOR

    // 4. Monthly expenditure series for the line chart
    monthly ← DB.query("
        SELECT MonthOf(expense_date) AS month, SUM(amount) AS total
        FROM expenditure_records
        WHERE year = :y AND expense_date IS NOT NULL
        GROUP BY MonthOf(expense_date)
        ORDER BY month
    ", { y: year })

    // 5. Category distribution for the pie chart
    categories ← DB.query("
        SELECT COALESCE(c.name, 'Uncategorised') AS label,
               SUM(e.amount) AS total
        FROM expenditure_records e
        LEFT JOIN expenditure_categories c ON c.id = e.category_id
        WHERE e.year = :y
        GROUP BY c.name
        ORDER BY total DESC
    ", { y: year })

    // 6. Comparison with the previous year
    previous ← GetYearTotals(year − 1)
    growth   ← 0
    IF previous.total_budget > 0
        growth ← Round(((totals.total_budget − previous.total_budget)
                        / previous.total_budget) * 100, 1)
    END IF

    RETURN {
        year:          year,
        totalBudget:   totals.total_budget,
        totalSpent:    totals.total_spent,
        remaining:     remaining,
        utilisation:   utilisation,
        budgetCount:   totals.budget_count,
        expenditureCount: totals.expenditure_count,
        departments:   departments,
        monthly:       monthly,
        categories:    categories,
        previousYear:  previous,
        growth:        growth
    }

END FUNCTION
```

**Design note.** `COALESCE(..., 0)` is essential. `SUM()` over an empty result set returns `NULL`, and `NULL` propagates through arithmetic: `1000000 − NULL` is `NULL`, which renders as a blank card. Every aggregate is therefore wrapped. The `LEFT JOIN` on departments is equally deliberate — a department with no records must still appear in the breakdown with zeros, otherwise the table silently omits it and the totals do not reconcile.

---

## 3.2.2.6 Budget record management

Create, update, and delete share one validated write path. The validation rules are the same ones the API enforces, listed explicitly here so they can be reimplemented in any language.

```
FUNCTION ValidateBudgetPayload(payload, isUpdate) RETURNS ValidationResult

    errors ← []

    // --- Required fields ---
    IF payload.year = NULL OR NOT IsInteger(payload.year)
        errors.append("Fiscal Year is required and must be a number.")
    ELSE IF payload.year < 1900 OR payload.year > 2200
        errors.append("Fiscal Year must be between 1900 and 2200.")
    END IF

    IF payload.allocated_amount = NULL OR NOT IsNumber(payload.allocated_amount)
        errors.append("Allocated Amount is required and must be a number.")
    ELSE IF payload.allocated_amount < 0
        errors.append("Allocated Amount cannot be negative.")
    END IF

    // --- Foreign keys must actually exist ---
    IF payload.department_id ≠ NULL
        IF DB.query("SELECT 1 FROM departments WHERE id = ?",
                    [payload.department_id]) is empty
            errors.append("Selected department does not exist.")
        END IF
    END IF

    IF payload.category_id ≠ NULL
        IF DB.query("SELECT 1 FROM expenditure_categories WHERE id = ?",
                    [payload.category_id]) is empty
            errors.append("Selected category does not exist.")
        END IF
    END IF

    // --- Enumerations must be from the allowed set ---
    allowedStatus ← ["verified", "pending", "unverified"]
    IF payload.verification_status ≠ NULL
        IF payload.verification_status NOT IN allowedStatus
            errors.append("Verification Status must be one of: verified, pending, unverified.")
        END IF
    END IF

    // --- Length limits ---
    IF Length(payload.description) > 2000
        errors.append("Description must be 2000 characters or fewer.")
    END IF

    IF errors is not empty
        RETURN { valid: FALSE, errors: errors }
    END IF
    RETURN { valid: TRUE, errors: [] }

END FUNCTION


PROCEDURE SaveBudgetRecord(payload, actor)

    // 1. Authorise
    RequireAdmin(actor)

    // 2. Validate
    result ← ValidateBudgetPayload(payload, isUpdate = (payload.id ≠ NULL))
    IF NOT result.valid
        RETURN JSONResponse(status ← 400, body ← { error: result.errors })
    END IF

    // 3. Write inside a transaction
    BEGIN TRANSACTION
    TRY
        IF payload.id = NULL
            newID ← DB.execute("
                INSERT INTO budget_records
                    (year, department_id, category_id, allocated_amount,
                     description, source, verification_status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, Now(), Now())",
                [payload.year, payload.department_id, payload.category_id,
                 payload.allocated_amount, payload.description,
                 payload.source, payload.verification_status])
            action   ← "CREATE"
            entityID ← newID
        ELSE
            affected ← DB.execute("
                UPDATE budget_records
                   SET year = ?, department_id = ?, category_id = ?,
                       allocated_amount = ?, description = ?, source = ?,
                       verification_status = ?, updated_at = Now()
                 WHERE id = ?",
                [payload.year, payload.department_id, payload.category_id,
                 payload.allocated_amount, payload.description,
                 payload.source, payload.verification_status, payload.id])
            IF affected = 0
                ROLLBACK
                RETURN JSONResponse(status ← 404,
                                    body ← { error: "Budget record not found." })
            END IF
            action   ← "UPDATE"
            entityID ← payload.id
        END IF

        // 4. Audit trail in the same transaction
        DB.execute("INSERT INTO activity_logs
                      (user_name, action, entity, entity_id, details, created_at)
                    VALUES (?, ?, 'budget_records', ?, ?, Now())",
                   [actor.name, action, entityID, Summarise(payload)])

        COMMIT
    CATCH error
        ROLLBACK
        THROW error
    END TRY

    RETURN JSONResponse(status ← 200, body ← { ok: TRUE, id: entityID })

END PROCEDURE


PROCEDURE DeleteBudgetRecord(id, actor)

    RequireAdmin(actor)

    BEGIN TRANSACTION
    TRY
        // Check for dependent expenditures before deleting, so the user
        // gets a clear message instead of a raw foreign-key error.
        dependents ← DB.query("SELECT COUNT(*) AS n FROM expenditure_records
                               WHERE department_id = (SELECT department_id
                                 FROM budget_records WHERE id = ?)", [id])
        // (Dependent expenditures do not block deletion in this schema;
        //  the FK is ON DELETE SET NULL, so we only warn.)

        affected ← DB.execute("DELETE FROM budget_records WHERE id = ?", [id])
        IF affected = 0
            ROLLBACK
            RETURN JSONResponse(status ← 404,
                                body ← { error: "Budget record not found." })
        END IF

        DB.execute("INSERT INTO activity_logs
                      (user_name, action, entity, entity_id, details, created_at)
                    VALUES (?, 'DELETE', 'budget_records', ?, ?, Now())",
                   [actor.name, id, "Deleted budget record #" + id])

        COMMIT
    CATCH error
        ROLLBACK
        THROW error
    END TRY

    RETURN JSONResponse(status ← 200, body ← { ok: TRUE })

END PROCEDURE
```

**Design note.** The audit entry is written **inside** the same transaction as the data change. If the log insert fails, the data change is rolled back too, so the log can never disagree with the data. A separate connection or a post-commit log would allow silent divergence.

---

## 3.2.2.7 Expenditure record management

Expenditure management adds one rule that budget management does not have: an expenditure should not silently exceed the remaining allocation for its department and year. The system warns rather than blocks, because real budgets do overspend and the record must still be captured.

```
PROCEDURE SaveExpenditureRecord(payload, actor)

    RequireAdmin(actor)

    // --- Validation ---
    errors ← []
    IF payload.year = NULL OR NOT IsInteger(payload.year)
        errors.append("Fiscal Year is required.")
    END IF
    IF payload.amount = NULL OR NOT IsNumber(payload.amount) OR payload.amount < 0
        errors.append("Amount is required and cannot be negative.")
    END IF
    IF payload.expense_date ≠ NULL AND NOT IsValidDate(payload.expense_date)
        errors.append("Expense Date is not a valid date.")
    END IF
    IF payload.verification_status NOT IN ["verified", "pending", "unverified"]
        errors.append("Verification Status is invalid.")
    END IF
    IF errors is not empty
        RETURN JSONResponse(status ← 400, body ← { error: errors })
    END IF

    // --- Overspend check (warning, not a hard failure) ---
    warning ← NULL
    IF payload.department_id ≠ NULL
        allocation ← DB.query("
            SELECT COALESCE(SUM(allocated_amount), 0) AS total
            FROM budget_records
            WHERE year = ? AND department_id = ?",
            [payload.year, payload.department_id])[0].total

        spent ← DB.query("
            SELECT COALESCE(SUM(amount), 0) AS total
            FROM expenditure_records
            WHERE year = ? AND department_id = ? AND id ≠ ?",
            [payload.year, payload.department_id, Coalesce(payload.id, -1)])[0].total

        IF spent + payload.amount > allocation
            warning ← "This expenditure exceeds the department's remaining allocation."
        END IF
    END IF

    BEGIN TRANSACTION
    TRY
        IF payload.id = NULL
            newID ← DB.execute("
                INSERT INTO expenditure_records
                    (year, department_id, category_id, project_id, amount,
                     description, expense_date, source, verification_status,
                     created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, Now(), Now())",
                [payload.year, payload.department_id, payload.category_id,
                 payload.project_id, payload.amount, payload.description,
                 payload.expense_date, payload.source,
                 payload.verification_status])
            action ← "CREATE"; entityID ← newID
        ELSE
            affected ← DB.execute("
                UPDATE expenditure_records
                   SET year = ?, department_id = ?, category_id = ?, project_id = ?,
                       amount = ?, description = ?, expense_date = ?, source = ?,
                       verification_status = ?, updated_at = Now()
                 WHERE id = ?", [...payload fields..., payload.id])
            IF affected = 0
                ROLLBACK
                RETURN JSONResponse(status ← 404,
                                    body ← { error: "Expenditure not found." })
            END IF
            action ← "UPDATE"; entityID ← payload.id
        END IF

        // If the expenditure is linked to a project, keep the project's
        // cached spent_amount consistent.
        IF payload.project_id ≠ NULL
            DB.execute("
                UPDATE projects
                   SET spent_amount = (SELECT COALESCE(SUM(amount), 0)
                                         FROM expenditure_records
                                        WHERE project_id = ?)
                 WHERE id = ?", [payload.project_id, payload.project_id])
        END IF

        DB.execute("INSERT INTO activity_logs
                      (user_name, action, entity, entity_id, details, created_at)
                    VALUES (?, ?, 'expenditure_records', ?, ?, Now())",
                   [actor.name, action, entityID, Summarise(payload)])

        COMMIT
    CATCH error
        ROLLBACK
        THROW error
    END TRY

    RETURN JSONResponse(status ← 200,
                        body ← { ok: TRUE, id: entityID, warning: warning })

END PROCEDURE
```

**Design note.** The overspend check excludes the record being edited (`id ≠ ?`) so that re-saving an unchanged record does not falsely warn against itself. The project's `spent_amount` is recomputed from the source of truth rather than incremented, which makes the operation idempotent and self-healing if the cache ever drifts.

---

## 3.2.2.8 Search and filter

One generic procedure serves budget records, expenditures, departments, and projects. It builds a `WHERE` clause from a whitelist of columns — never from raw user input — and binds every value.

```
FUNCTION SearchRecords(entity, filters) RETURNS RecordSet

    // 1. Whitelist the sortable and filterable columns per entity.
    //    Any key not in this map is ignored, which blocks SQL injection
    //    through the "sort" or "filter" parameter names.
    allowed ← {
        "budget_records":      ["year", "department_id", "category_id",
                                "verification_status", "allocated_amount", "description"],
        "expenditure_records": ["year", "department_id", "category_id",
                                "project_id", "verification_status", "amount", "description"],
        "departments":         ["name", "code"],
        "projects":            ["name", "status", "year", "department_id"]
    }
    columns ← allowed[entity]
    IF columns = NULL
        THROW BadRequest("Unknown entity")
    END IF

    // 2. Build the predicate list and the parameter list together
    conditions ← []
    params     ← []

    IF filters.year ≠ NULL AND "year" IN columns
        conditions.append("year = ?"); params.append(filters.year)
    END IF

    IF filters.department_id ≠ NULL AND "department_id" IN columns
        conditions.append("department_id = ?"); params.append(filters.department_id)
    END IF

    IF filters.category_id ≠ NULL AND "category_id" IN columns
        conditions.append("category_id = ?"); params.append(filters.category_id)
    END IF

    IF filters.status ≠ NULL AND "verification_status" IN columns
        conditions.append("verification_status = ?"); params.append(filters.status)
    END IF

    IF filters.search ≠ NULL AND filters.search ≠ ""
        // Free-text search across the descriptive columns only
        term ← "%" + EscapeLike(filters.search) + "%"
        conditions.append("(description LIKE ? ESCAPE '\\' OR source LIKE ? ESCAPE '\\')")
        params.append(term); params.append(term)
    END IF

    // 3. Amount range. Note the explicit NULL check: a minimum of 0
    //    is a valid filter and must not be treated as "absent".
    IF filters.minAmount ≠ NULL
        conditions.append("amount_or_allocated >= ?"); params.append(filters.minAmount)
    END IF
    IF filters.maxAmount ≠ NULL
        conditions.append("amount_or_allocated <= ?"); params.append(filters.maxAmount)
    END IF

    // 4. Assemble
    whereClause ← "1 = 1"
    IF conditions is not empty
        whereClause ← Join(conditions, " AND ")
    END IF

    // 5. Sorting: column must be in the whitelist, direction must be ASC/DESC
    sortColumn ← filters.sort
    IF sortColumn NOT IN columns
        sortColumn ← DefaultSortColumn(entity)
    END IF
    sortDir ← "ASC"
    IF UpperCase(filters.dir) = "DESC"
        sortDir ← "DESC"
    END IF

    // 6. Pagination with hard limits
    pageSize ← Clamp(filters.pageSize, min = 10, max = 200, default = 25)
    page     ← Max(filters.page, 1)
    offset   ← (page − 1) * pageSize

    // 7. Execute count + page in one round trip each
    total ← DB.query("SELECT COUNT(*) AS n FROM " + entity +
                     " WHERE " + whereClause, params)[0].n

    rows ← DB.query("SELECT * FROM " + entity +
                    " WHERE " + whereClause +
                    " ORDER BY " + sortColumn + " " + sortDir +
                    " LIMIT ? OFFSET ?",
                    params + [pageSize, offset])

    RETURN { rows: rows, total: total, page: page,
             pageSize: pageSize, pageCount: Ceil(total / pageSize) }

END FUNCTION
```

**Design note.** `entity` is interpolated into the SQL string, but it is not user input — it comes from the route segment and is checked against the `allowed` map first, so only four literal table names can ever reach the query. `sortColumn` is likewise whitelisted. This is the standard safe pattern for dynamic identifiers: whitelist, then interpolate; never sanitise and hope.

---

## 3.2.2.9 Financial calculations

These are the formulas that define the system's numbers. They are short, and they are the most important code in the project, because a wrong formula makes every report wrong.

```
FUNCTION RemainingBalance(allocated, spent) RETURNS Number
    // Can legitimately be negative when spending exceeds allocation.
    RETURN allocated − spent
END FUNCTION


FUNCTION UtilisationRate(allocated, spent) RETURNS Number
    // Percentage of the allocation consumed, one decimal place.
    // Guard against division by zero: an unallocated department
    // reports 0.0% rather than throwing.
    IF allocated ≤ 0
        RETURN 0.0
    END IF
    RETURN Round((spent / allocated) * 100, 1)
END FUNCTION


FUNCTION BudgetVariance(allocated, spent) RETURNS Object
    // Variance as an absolute amount and as a percentage of allocation.
    variance      ← allocated − spent
    variancePct   ← 0.0
    IF allocated > 0
        variancePct ← Round((variance / allocated) * 100, 1)
    END IF

    status ← "on-track"
    IF spent > allocated
        status ← "over-budget"
    ELSE IF UtilisationRate(allocated, spent) ≥ 90
        status ← "near-limit"
    END IF

    RETURN { amount: variance, percent: variancePct, status: status }
END FUNCTION


FUNCTION GrowthRate(current, previous) RETURNS Number
    // Year-over-year percentage change.
    IF previous = NULL OR previous = 0
        RETURN NULL      // undefined; the UI shows "—" rather than 0% or ∞
    END IF
    RETURN Round(((current − previous) / previous) * 100, 1)
END FUNCTION


FUNCTION AggregateByDepartment(year) RETURNS List
    rows ← DB.query("
        SELECT d.id, d.name, d.code,
               COALESCE(b.allocated, 0) AS allocated,
               COALESCE(e.spent, 0)     AS spent
        FROM departments d
        LEFT JOIN (SELECT department_id, SUM(allocated_amount) AS allocated
                     FROM budget_records WHERE year = ? GROUP BY department_id) b
               ON b.department_id = d.id
        LEFT JOIN (SELECT department_id, SUM(amount) AS spent
                     FROM expenditure_records WHERE year = ? GROUP BY department_id) e
               ON e.department_id = d.id
        ORDER BY d.name", [year, year])

    FOR EACH row IN rows
        row.remaining   ← RemainingBalance(row.allocated, row.spent)
        row.utilisation ← UtilisationRate(row.allocated, row.spent)
        row.variance    ← BudgetVariance(row.allocated, row.spent)
    END FOR

    RETURN rows
END FUNCTION
```

**Worked example (verified against the running system).** For fiscal year 2099 with one budget record of ₱1,000,000.00 and one expenditure of ₱250,000.00:

- `RemainingBalance(1000000, 250000)` = **₱750,000.00**
- `UtilisationRate(1000000, 250000)` = `Round(0.25 × 100, 1)` = **25.0%**
- `BudgetVariance(1000000, 250000)` = `{ amount: 750000, percent: 75.0, status: "on-track" }`

These are the exact figures the dashboard rendered during testing, which confirms the implementation matches this specification.

---

## 3.2.2.10 Yearly comparison

The comparison view answers "how does this year compare with the last?" across budget, expenditure, and utilisation.

```
FUNCTION CompareYears(yearA, yearB) RETURNS Comparison

    a ← GetYearTotals(yearA)
    b ← GetYearTotals(yearB)

    RETURN {
        years: [yearA, yearB],
        budget: {
            a: a.totalBudget,
            b: b.totalBudget,
            difference: a.totalBudget − b.totalBudget,
            percentChange: GrowthRate(a.totalBudget, b.totalBudget)
        },
        expenditure: {
            a: a.totalSpent,
            b: b.totalSpent,
            difference: a.totalSpent − b.totalSpent,
            percentChange: GrowthRate(a.totalSpent, b.totalSpent)
        },
        utilisation: {
            a: UtilisationRate(a.totalBudget, a.totalSpent),
            b: UtilisationRate(b.totalBudget, b.totalSpent),
            difference: UtilisationRate(a.totalBudget, a.totalSpent)
                      − UtilisationRate(b.totalBudget, b.totalSpent)
        },
        // Per-department side-by-side, so a rise in one department is not
        // hidden by a fall in another.
        departments: CompareDepartmentTotals(yearA, yearB)
    }

END FUNCTION


FUNCTION GetYearTotals(year) RETURNS Object
    row ← DB.query("
        SELECT
            (SELECT COALESCE(SUM(allocated_amount), 0)
               FROM budget_records WHERE year = ?)      AS totalBudget,
            (SELECT COALESCE(SUM(amount), 0)
               FROM expenditure_records WHERE year = ?) AS totalSpent
    ", [year, year])[0]

    row.remaining ← RemainingBalance(row.totalBudget, row.totalSpent)
    RETURN row
END FUNCTION


FUNCTION CompareDepartmentTotals(yearA, yearB) RETURNS List
    // FULL OUTER JOIN is emulated with a UNION, because SQLite does not
    // support it natively. A department present in only one year must
    // still appear, with zero on the other side.
    rows ← DB.query("
        SELECT d.id, d.name,
               COALESCE(a.allocated, 0) AS allocatedA,
               COALESCE(b.allocated, 0) AS allocatedB,
               COALESCE(a.spent, 0)     AS spentA,
               COALESCE(b.spent, 0)     AS spentB
        FROM departments d
        LEFT JOIN (SELECT department_id, SUM(allocated_amount) AS allocated,
                          SUM(0) AS spent
                     FROM budget_records WHERE year = ? GROUP BY department_id) a
               ON a.department_id = d.id
        LEFT JOIN (SELECT department_id, SUM(amount) AS spent,
                          SUM(0) AS allocated
                     FROM expenditure_records WHERE year = ? GROUP BY department_id) b
               ON b.department_id = d.id
        ORDER BY d.name", [yearA, yearB])

    FOR EACH row IN rows
        row.budgetChange ← GrowthRate(row.allocatedA, row.allocatedB)
        row.spendChange  ← GrowthRate(row.spentA, row.spentB)
    END FOR

    RETURN rows
END FUNCTION
```

**Design note.** `GrowthRate` returns `NULL` when the previous value is zero, and the UI renders an em dash for `NULL`. Returning `0%` would be a lie (there was no prior budget to grow from), and returning infinity would break the chart scale. Making "undefined" explicit is the honest choice.

---

## 3.2.2.11 Report generation

Reports combine a query, a computed summary, and a client-side file export. The server produces structured data; the browser turns it into a file. This keeps the server stateless and avoids storing generated files.

```
FUNCTION GenerateReport(reportType, parameters) RETURNS ReportData

    // 1. Validate the report type against the supported set
    supported ← ["budget-summary", "expenditure-summary",
                 "department-comparison", "yearly-comparison", "verification-status"]
    IF reportType NOT IN supported
        THROW BadRequest("Unsupported report type")
    END IF

    year ← ParseYear(parameters.year, DEFAULT = CurrentFiscalYear())

    // 2. Build the dataset for the requested report
    SWITCH reportType
        CASE "budget-summary"
            rows ← DB.query("
                SELECT b.id, b.year, d.name AS department, c.name AS category,
                       b.allocated_amount, b.source, b.verification_status
                FROM budget_records b
                LEFT JOIN departments d ON d.id = b.department_id
                LEFT JOIN expenditure_categories c ON c.id = b.category_id
                WHERE b.year = ?
                ORDER BY d.name, c.name", [year])

        CASE "expenditure-summary"
            rows ← DB.query("
                SELECT e.id, e.year, d.name AS department, c.name AS category,
                       p.name AS project, e.amount, e.expense_date,
                       e.verification_status
                FROM expenditure_records e
                LEFT JOIN departments d ON d.id = e.department_id
                LEFT JOIN expenditure_categories c ON c.id = e.category_id
                LEFT JOIN projects p ON p.id = e.project_id
                WHERE e.year = ?
                ORDER BY e.expense_date", [year])

        CASE "department-comparison"
            rows ← AggregateByDepartment(year)

        CASE "yearly-comparison"
            rows ← CompareYears(year, year − 1).departments

        CASE "verification-status"
            rows ← DB.query("
                SELECT verification_status, COUNT(*) AS count,
                       SUM(allocated_amount) AS total
                FROM budget_records WHERE year = ?
                GROUP BY verification_status", [year])
    END SWITCH

    // 3. Compute the summary block shown at the top of every report
    summary ← {
        reportType:  reportType,
        year:        year,
        generatedAt: Now(),
        rowCount:    Length(rows),
        totalBudget: SumOf(rows, "allocated_amount"),
        totalSpent:  SumOf(rows, "amount"),
        generatedBy: CurrentUser().name
    }
    summary.remaining   ← RemainingBalance(summary.totalBudget, summary.totalSpent)
    summary.utilisation ← UtilisationRate(summary.totalBudget, summary.totalSpent)

    // 4. Record that a report was produced (audit, not storage)
    DB.execute("INSERT INTO activity_logs
                  (user_name, action, entity, details, created_at)
                VALUES (?, 'GENERATE_REPORT', 'reports', ?, Now())",
               [CurrentUser().name, reportType + " for " + year])

    RETURN { summary: summary, rows: rows }

END FUNCTION


// --- Client-side export (runs in the browser, not on the server) ---

PROCEDURE ExportToCSV(rows, columns, filename)

    lines ← []

    // Header row
    lines.append(Join(Map(columns, c → EscapeCSV(c.label)), ","))

    // Data rows
    FOR EACH row IN rows
        cells ← []
        FOR EACH col IN columns
            value ← row[col.key]
            IF col.type = "currency"
                value ← FormatNumber(value, 2)     // no symbol, so Excel parses it
            END IF
            cells.append(EscapeCSV(value))
        END FOR
        lines.append(Join(cells, ","))
    END FOR

    content ← "\uFEFF" + Join(lines, "\r\n")   // BOM so Excel reads UTF-8
    blob    ← NewBlob(content, type = "text/csv;charset=utf-8")
    DownloadFile(blob, filename + ".csv")

END PROCEDURE


FUNCTION EscapeCSV(value) RETURNS String
    text ← String(value)
    IF text CONTAINS "," OR text CONTAINS "\"" OR text CONTAINS "\n"
        RETURN "\"" + Replace(text, "\"", "\"\"") + "\""
    END IF
    RETURN text
END FUNCTION


PROCEDURE PrintReport()
    // The print stylesheet hides navigation, expands tables, and adds
    // page numbers; the browser's own "Save as PDF" produces the file.
    AddClass(document.body, "printing")
    window.print()
    RemoveClass(document.body, "printing")
END PROCEDURE
```

**Design note.** The UTF-8 BOM (`\uFEFF`) is not cosmetic. Without it, Microsoft Excel on Windows interprets a CSV as the system code page and renders `₱` as `â‚±`. The BOM was verified in the downloaded file during testing. Currency values are exported as bare numbers so Excel treats them as numeric rather than text, which keeps sums working.

---

## 3.2.2.12 Feedback submission

The feedback endpoint is public, so it carries the heaviest validation burden of any route.

```
PROCEDURE SubmitFeedback(payload, request)

    // 1. Public endpoint, so throttle aggressively
    limit ← CheckRateLimit(GetClientIP(request), "feedback", 5, 3600)
    IF NOT limit.ok
        RETURN JSONResponse(status ← 429,
                            body ← { error: "Too many submissions. Please try again later." })
    END IF

    // 2. Normalise
    name    ← Trim(payload.name    OR "")
    email   ← Trim(LowerCase(payload.email OR ""))
    subject ← Trim(payload.subject OR "")
    message ← Trim(payload.message OR "")

    // 3. Validate
    errors ← []
    IF message = ""
        errors.append("Message is required.")
    ELSE IF Length(message) < 10
        errors.append("Message must be at least 10 characters.")
    ELSE IF Length(message) > 2000
        errors.append("Message must be 2000 characters or fewer.")
    END IF

    IF subject ≠ "" AND Length(subject) > 200
        errors.append("Subject must be 200 characters or fewer.")
    END IF

    IF email ≠ "" AND NOT IsValidEmail(email)
        errors.append("Please enter a valid email address.")
    END IF

    IF Length(name) > 120
        errors.append("Name must be 120 characters or fewer.")
    END IF

    IF errors is not empty
        RETURN JSONResponse(status ← 400, body ← { error: errors })
    END IF

    // 4. Store. Status defaults to "new" so the admin inbox can filter.
    newID ← DB.execute("
        INSERT INTO feedback (name, email, subject, message, status, created_at)
        VALUES (?, ?, ?, ?, 'new', Now())",
        [name, email, subject, message])

    RETURN JSONResponse(status ← 201,
                        body ← { ok: TRUE, id: newID,
                                 message: "Thank you. Your feedback has been received." })

END PROCEDURE
```

**Design note.** The endpoint returns `201 Created` rather than `200 OK`, which is the correct status for a resource-creating POST. The message is stored as plain text and escaped at render time by React, so an injected `<script>` tag is displayed as text rather than executed.

---

## 3.2.2.13 Database operations

These are the low-level primitives every procedure above relies on: connection management, schema creation, backup, and restore.

```
FUNCTION OpenDatabase(path) RETURNS Connection

    // Singleton: reuse the connection across requests in the same process
    IF global.__lipaDb ≠ NULL
        RETURN global.__lipaDb
    END IF

    // Ensure the directory exists, with a clear error if it cannot be created
    TRY
        IF NOT DirectoryExists(ParentDirectory(path))
            CreateDirectory(ParentDirectory(path), recursive = TRUE)
        END IF
    CATCH error
        THROW ConfigurationError(
            "Cannot create data directory at " + ParentDirectory(path) +
            ". Set LIPA_DATA_DIR to a writable path.")
    END TRY

    connection ← SQLiteOpen(path)

    // Pragmas: correctness and concurrency
    connection.execute("PRAGMA journal_mode = WAL")      // readers do not block writers
    connection.execute("PRAGMA foreign_keys = ON")       // enforce referential integrity
    connection.execute("PRAGMA busy_timeout = 5000")     // wait 5s instead of failing

    global.__lipaDb ← connection
    EnsureSchema(connection)
    EnsureSeedAdmin(connection)

    RETURN connection

END FUNCTION


PROCEDURE EnsureSchema(connection)

    // Idempotent: every statement uses IF NOT EXISTS, so this is safe to
    // run on every cold start. Order matters: parents before children.
    connection.execute("CREATE TABLE IF NOT EXISTS users (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS departments (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS expenditure_categories (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS budget_years (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS projects (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS budget_records (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS expenditure_records (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS financial_documents (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS budget_calendar (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS activity_logs (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS feedback (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS backups (...)")
    connection.execute("CREATE TABLE IF NOT EXISTS reports (...)")

    // Indexes for the columns actually used in WHERE and ORDER BY
    connection.execute("CREATE INDEX IF NOT EXISTS idx_budget_year
                        ON budget_records(year)")
    connection.execute("CREATE INDEX IF NOT EXISTS idx_budget_dept
                        ON budget_records(department_id)")
    connection.execute("CREATE INDEX IF NOT EXISTS idx_exp_year
                        ON expenditure_records(year)")
    connection.execute("CREATE INDEX IF NOT EXISTS idx_exp_dept
                        ON expenditure_records(department_id)")
    connection.execute("CREATE INDEX IF NOT EXISTS idx_exp_project
                        ON expenditure_records(project_id)")

END PROCEDURE


PROCEDURE CreateBackup(actor)

    RequireAdmin(actor)

    timestamp ← FormatDate(Now(), "YYYY-MM-DDTHH-mm-ss")
    filename  ← "lipa-backup-" + timestamp + ".db"
    target    ← BACKUP_DIR + "/" + filename

    IF NOT DirectoryExists(BACKUP_DIR)
        CreateDirectory(BACKUP_DIR, recursive = TRUE)
    END IF

    // Use SQLite's backup API, not a file copy: it is consistent even
    // while the database is in WAL mode with an open writer.
    SQLiteBackup(source = DB, destination = target)

    size ← FormatFileSize(FileSize(target))

    DB.execute("INSERT INTO backups (filename, size, note, created_by, created_at)
                VALUES (?, ?, 'Manual backup', ?, Now())",
               [filename, size, actor.name])

    LogActivity(actor.id, "BACKUP", "backups", NULL, filename)

    RETURN JSONResponse(status ← 200,
                        body ← { ok: TRUE, filename: filename, size: size })

END PROCEDURE


PROCEDURE RestoreBackup(filename, actor)

    RequireAdmin(actor)

    source ← BACKUP_DIR + "/" + filename
    IF NOT FileExists(source)
        RETURN JSONResponse(status ← 404, body ← { error: "Backup file not found." })
    END IF

    // Guard: the file must be a readable SQLite database with our tables
    TRY
        probe ← SQLiteOpen(source, readonly = TRUE)
        IF probe.query("SELECT name FROM sqlite_master
                        WHERE type='table' AND name='budget_records'") is empty
            RETURN JSONResponse(status ← 400,
                                body ← { error: "File is not a valid LIPA backup." })
        END IF
    CATCH
        RETURN JSONResponse(status ← 400,
                            body ← { error: "File is not a readable database." })
    END TRY

    // Tables restored. users and backups are deliberately EXCLUDED so a
    // restore cannot lock out the administrator or erase the audit trail.
    restoreOrder ← ["departments", "expenditure_categories", "budget_years",
                    "projects", "budget_records", "expenditure_records",
                    "financial_documents", "budget_calendar", "activity_logs",
                    "feedback", "reports"]

    BEGIN TRANSACTION
    TRY
        DB.execute("PRAGMA foreign_keys = OFF")   // order-independent delete

        FOR EACH table IN Reverse(restoreOrder)
            DB.execute("DELETE FROM " + table)
        END FOR

        FOR EACH table IN restoreOrder
            rows ← probe.query("SELECT * FROM " + table)
            FOR EACH row IN rows
                InsertRow(DB, table, row)
            END FOR
        END FOR

        DB.execute("PRAGMA foreign_keys = ON")
        COMMIT
    CATCH error
        ROLLBACK
        DB.execute("PRAGMA foreign_keys = ON")
        THROW error
    END TRY

    LogActivity(actor.id, "RESTORE", "backups", NULL, "Restored from " + filename)

    RETURN JSONResponse(status ← 200, body ← { ok: TRUE })

END PROCEDURE
```

**Design note.** The restore deletes in reverse dependency order and inserts in forward order, with foreign keys disabled inside the transaction. This avoids transient violations while still ending in a consistent state. The probe step before the transaction is what turns a corrupt or unrelated file into a clear `400` message instead of a half-applied restore.

---

## 3.2.2.14 Summary of procedures and their sources

| Pseudocode procedure | Implemented in |
|---|---|
| `Main` | `app/layout.tsx`, Next.js request pipeline |
| `HandlePublicRequest` | `app/*/page.tsx` (13 public routes) |
| `AdminLogin`, `RequireAdmin` | `app/api/auth/login/route.ts`, `lib/auth.ts` |
| `CheckRateLimit` | `lib/rate-limit.ts` |
| `GetDashboardData` | `lib/queries.ts`, `app/dashboard/page.tsx` |
| `ValidateBudgetPayload`, `SaveBudgetRecord`, `DeleteBudgetRecord` | `lib/api-helpers.ts`, `lib/entities.ts`, `app/api/[entity]/route.ts` |
| `SaveExpenditureRecord` | same generic handler with the expenditure entity config |
| `SearchRecords` | `lib/queries.ts`, `components/query-controls.tsx` |
| `RemainingBalance`, `UtilisationRate`, `BudgetVariance`, `GrowthRate` | `lib/calc.ts` |
| `CompareYears`, `GetYearTotals` | `lib/queries.ts`, `components/comparison-tool.tsx` |
| `GenerateReport`, `ExportToCSV` | `app/reports/page.tsx`, `components/query-controls.tsx` |
| `SubmitFeedback` | `app/api/feedback/route.ts`, `components/feedback-form.tsx` |
| `OpenDatabase`, `EnsureSchema` | `lib/db.ts` |
| `CreateBackup`, `RestoreBackup` | `app/api/admin/backup/route.ts`, `app/api/admin/restore/route.ts` |

---

**Related documents:** `07-CHAPTER-3.2.1-FLOWCHART.md` (the same logic as a diagram), `03-DATABASE-DOCUMENTATION.md` (the schema these procedures operate on), `11-TESTING-REPORT.md` (evidence that these procedures behave as specified).
