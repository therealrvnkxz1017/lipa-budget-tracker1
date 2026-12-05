# 6. InfinityFree Compatibility Report and Migration Plan

**Verdict up front: the LIPA BUDGET TRACKER, as built, cannot run on InfinityFree free hosting.** Not "with some tweaking", not "with a workaround" — it cannot run at all, because InfinityFree free hosting executes only PHP and serves static HTML/CSS/JavaScript. This application is a Next.js 14 server application that requires a Node.js runtime and a native SQLite module. There is no Node.js on the platform and no way to add it.

This document explains precisely why, what would have to change, and gives you a complete, honest path forward. It does **not** pretend the existing code can be uploaded as-is.

---

## 6.1 What InfinityFree actually provides

The following is taken from InfinityFree's own support forum (statements by their administrator, 2025):

| Platform feature | InfinityFree free hosting | Source |
|---|---|---|
| Static HTML, CSS, JavaScript | ✅ Supported | Forum: "Only PHP and HTML are supported... client side scripts like javascript also work" |
| PHP | ✅ Supported — currently PHP **8.3.x**, a single version at a time | Forum: "We only provide one PHP version at a time... PHP version 8.3.19 is set by default" |
| MySQL / MariaDB | ✅ Supported via phpMyAdmin, `PDO_MySQL` and `mysqli` | Standard feature of the free plan |
| **Node.js** | ❌ **Not supported** | Forum: "The free hosting platform does not currently support Python (Or any other backend language outside of PHP/SQL)" |
| Python, Ruby, Perl, Go, Java | ❌ Not supported | Same statement |
| Custom server processes / long-running daemons | ❌ Not possible | Shared hosting model |
| SSH / shell access | ❌ Not on the free plan | Shared hosting model |
| `npm install`, `node`, `next build` | ❌ No runtime to execute them | Consequence of the above |
| Persistent writable filesystem for a database file | ⚠️ Files persist, but SQLite is not a supported database | See 6.2 |
| Cron jobs | ⚠️ Limited/unavailable on free plan | Check current plan terms |

Note that InfinityFree's **premium** hosting does advertise Node.js support through cPanel. That is a different product with a different price and a different technical environment. This report concerns the free plan, which is what "InfinityFree" almost always means in a school or thesis context.

---

## 6.2 Why the current application cannot be uploaded

The LIPA BUDGET TRACKER is not a static website. It has a server tier. Five specific requirements make it incompatible:

**1. It needs a Node.js process.**
`package.json` declares `"next": "^14.2.35"` and the app is built with `next build` / `next start`. Next.js server rendering, route handlers (`app/api/**/route.ts`), the cookie guard in `app/admin/(dashboard)/layout.tsx`, and server components all execute inside a Node.js process. InfinityFree has no Node.js binary. Uploading `.next/` would produce a folder of files that nothing can execute.

**2. It needs a native binary module.**
`better-sqlite3@11.3.0` is a C++ addon compiled to `better_sqlite3.node` at install time. Even if Node.js existed on the host, this binary is compiled for a specific OS and CPU architecture and would have to be rebuilt on the server. There is no compiler and no `npm` on shared PHP hosting.

**3. It needs an embedded SQLite database file.**
`lib/db.ts` opens `data/lipa.db` with `new Database(DB_PATH)`, enables WAL mode, and writes to the file on every insert and update. InfinityFree's supported database is MySQL, accessed over a socket with credentials. SQLite is not offered, and PHP's SQLite extension is not guaranteed to be enabled. The application has no MySQL driver and no connection-string handling.

**4. It needs a writable, persistent application directory.**
The app creates `data/` and `data/backups/` relative to `process.cwd()`. On shared hosting the web root is writable, but the application never gets far enough to use it because there is no runtime.

**5. Secrets are read through Node's environment.**
`AUTH_SECRET` is read with `process.env.AUTH_SECRET` inside `lib/auth.ts` and used by the `jose` library to sign HS256 JWTs. PHP has no `process.env` in the Node sense and no `jose` package; the equivalent would be PHP's native `password_hash` plus a server-side session.

**Conclusion:** this is an architecture mismatch, not a configuration problem. No `.htaccess` rule, no `web.config`, and no amount of file shuffling will make a Node.js server application execute on a PHP-only host.

---

## 6.3 Feature-by-feature compatibility matrix

Every major capability of the current system, and what it would require on InfinityFree:

| Capability in current app | Implementation today | Runs on InfinityFree? | What it would need |
|---|---|---|---|
| Public pages (Home, About, FAQ, Departments, Projects, Documents, Timeline) | Next.js server components + SQLite reads | ❌ | Rewrite as `.php` pages with PDO queries |
| Analytics and Reports | Server-side SQL aggregation, Recharts on the client | ❌ | PHP aggregation endpoints returning JSON + a JS chart library |
| Administrator login | `bcryptjs` + `jose` JWT in httpOnly cookie | ❌ | `password_hash()` / `password_verify()` + PHP `$_SESSION` |
| Session validation on `/admin/*` | Server layout reads cookie, redirects | ❌ | `session_start()` guard at the top of every admin page |
| CRUD for 11 entities | Generic `EntityConfig` + `/api/[entity]` handlers | ❌ | One PHP controller per entity, or a generic PDO CRUD class |
| Server-side validation | `validatePayload()` in `lib/api-helpers.ts` | ❌ | Port the same rules to a PHP validator |
| Search and filters | SQL `LIKE` + parameterised `WHERE` clauses | ❌ | Identical SQL through PDO prepared statements |
| Financial calculations (remaining, utilisation %) | SQL expressions + `lib/calc.ts` | ❌ | Same arithmetic in PHP or in SQL |
| Charts | Recharts (client-side React) | ⚠️ Client JS works, but the React/Next build does not | Rewrite with Chart.js or plain SVG |
| CSV / Excel export | Client-side Blob download | ✅ Client JS works | Keep as-is if the page is plain HTML |
| Print to PDF | `@media print` CSS + `window.print()` | ✅ Works | Keep as-is |
| Backup / restore | Copies `lipa.db` file | ❌ | `mysqldump` is unavailable; use phpMyAdmin export |
| Rate limiting on login | In-memory `Map` in `lib/rate-limit.ts` | ❌ | Store attempt counters in MySQL, or use `.htaccess` basic auth |
| Feedback form | `POST /api/feedback` | ❌ | `feedback.php` with a PDO insert |
| Dark mode, responsive glass UI | CSS variables + Tailwind output | ✅ Pure CSS/JS | Keep the compiled CSS |
| File uploads / document viewer | Metadata only, no binary storage | ⚠️ PHP can upload, but the free plan has limits | `move_uploaded_file()` with size/type checks |

The pattern is clear: **everything that is presentation works; everything that is server logic must be rewritten in PHP.**

---

## 6.4 Your three realistic options

### Option 1 — Rebuild the server tier in PHP + MySQL (required if you must use InfinityFree)

Keep the design, the pages, and the database schema. Replace the Next.js server with PHP. This is a genuine rebuild of roughly the backend half of the project — realistically **two to four weeks** of part-time work for one developer, because there are 11 entities, 12 admin pages, 9 public pages, authentication, and reporting.

The advantage: InfinityFree is free, MySQL is reliable, and PHP is well documented. The disadvantage: you now maintain two codebases if you also keep the Next.js version.

A detailed step-by-step tutorial is in Section 6.6.

### Option 2 — Host the existing app on a Node.js host (recommended if you want to keep the code)

The application already works. Deploy it somewhere that runs Node.js with a persistent disk:

- **Render** — free tier available, paid tier needed for a persistent disk
- **Railway** — usage-based, supports volumes
- **Fly.io** — free allowance, supports volumes
- **A VPS** — DigitalOcean, Linode, AWS Lightsail, or your school's server

See `04-DEPLOY-NETLIFY.md` Section 4.9 and `05-DEPLOY-VERCEL.md` Section 5.9 for exact steps. This requires **zero code changes** and preserves all 40 features. If your only reason for choosing InfinityFree is cost, note that a small paid instance with a 1 GB disk is a few dollars a month, and a school server is often free.

### Option 3 — Hybrid: static frontend on InfinityFree, API elsewhere

Compile the public pages to static HTML (`next build` with `output: 'export'` — but note this disables API routes and server rendering, so the admin area breaks), host the static files on InfinityFree, and point the admin at a Node API on another host. This is the most fragile option and creates CORS and cookie problems. **Not recommended.**

**Recommendation:** if InfinityFree is a hard requirement from your school or client, take Option 1 and budget the time honestly. If it is merely a convenient free host, take Option 2 — you already have a working, tested application.

---

## 6.5 What a PHP port must preserve

Before writing code, lock down what must not change. These are the parts of the current system that define it:

**Database schema.** The 13 tables documented in `03-DATABASE-DOCUMENTATION.md` map cleanly to MySQL with small type changes:

| SQLite type | MySQL type | Note |
|---|---|---|
| `INTEGER PRIMARY KEY AUTOINCREMENT` | `INT AUTO_INCREMENT PRIMARY KEY` | |
| `TEXT` | `VARCHAR(255)` or `TEXT` | Use `VARCHAR` for indexed/short fields |
| `REAL` | `DECIMAL(15,2)` | **Important:** money must be `DECIMAL`, never `FLOAT` |
| `INTEGER` (boolean 0/1) | `TINYINT(1)` | |
| `TEXT DEFAULT (datetime('now'))` | `TIMESTAMP DEFAULT CURRENT_TIMESTAMP` | |
| `FOREIGN KEY ... ON DELETE CASCADE` | Same syntax, requires InnoDB | Default engine in MySQL 8 |

**Business rules.** Remaining balance = allocated − spent. Utilisation = spent ÷ allocated × 100, guarded against division by zero. A budget record's fiscal year must exist in `budget_years`. These rules live in `lib/calc.ts` and `lib/queries.ts` today and must be reproduced exactly, or the numbers will not match the documented system.

**Design.** The Liquid Glass aesthetic is defined in `app/globals.css` through CSS custom properties (`--glass`, `--glass-soft`, `--line`, `--ink`, `--soft`) plus `backdrop-filter: blur()`. That CSS is framework-independent. Copy it into `assets/css/glass.css` and every PHP page inherits the look. Do not redesign.

**Navigation.** The sidebar structure in `lib/nav.ts` (public items and admin items) should become a PHP include, so there is one source of truth.

---

## 6.6 Step-by-step: building the PHP + MySQL version on InfinityFree

This is a real tutorial. Follow it in order. It assumes no prior InfinityFree experience.

### Step 1 — Create the hosting account

1. Go to <https://www.infinityfree.com> and click **Sign Up**.
2. Register with an email address, then confirm the email.
3. Click **Create Account**, choose a free subdomain such as `lipa-budget-tracker.infinityfreeapp.com`, and pick the free hosting plan.
4. Wait for provisioning (usually a few minutes). You will receive an email with:
   - **Control Panel URL**
   - **FTP host, username, password**
   - **MySQL host, database name, username, password**

Write these down. You will need all of them.

### Step 2 — Create the MySQL database

1. Open the **Control Panel** from the client area.
2. Click **MySQL Databases**.
3. Enter a database name, for example `lipa`. InfinityFree prefixes it, giving something like `if0_38123456_lipa`. **The full prefixed name is what you use in code.**
4. Click **Create Database**.
5. Note the four values shown: host (usually `sqlXXX.infinityfree.com`), database name, username, password.

### Step 3 — Create the tables in phpMyAdmin

1. In the control panel, click **phpMyAdmin** next to your database.
2. Select your database in the left sidebar.
3. Click the **SQL** tab, paste the schema below, and click **Go**.

This is the MySQL translation of the verified SQLite schema. It creates all 13 tables with correct types, primary keys, foreign keys and indexes.

```sql
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(40) NOT NULL DEFAULT 'admin',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  code VARCHAR(20) NOT NULL UNIQUE,
  head VARCHAR(150) NULL,
  contact_email VARCHAR(190) NULL,
  description TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE budget_years (
  id INT AUTO_INCREMENT PRIMARY KEY,
  year INT NOT NULL UNIQUE,
  total_budget DECIMAL(15,2) NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE expenditure_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  code VARCHAR(20) NOT NULL UNIQUE,
  description TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE projects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  department_id INT NULL,
  fiscal_year INT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'planned',
  budget_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  start_date DATE NULL,
  end_date DATE NULL,
  description TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_projects_department FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE budget_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fiscal_year INT NOT NULL,
  department_id INT NULL,
  category VARCHAR(120) NULL,
  allocated_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  description TEXT NULL,
  source VARCHAR(120) NULL,
  verification_status VARCHAR(30) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_budget_department FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
  INDEX idx_budget_year (fiscal_year),
  INDEX idx_budget_department (department_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE expenditure_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fiscal_year INT NOT NULL,
  department_id INT NULL,
  category VARCHAR(120) NULL,
  amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  payee VARCHAR(180) NULL,
  description TEXT NULL,
  expenditure_date DATE NULL,
  verification_status VARCHAR(30) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_expenditure_department FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
  INDEX idx_exp_year (fiscal_year),
  INDEX idx_exp_department (department_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE financial_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  document_type VARCHAR(80) NULL,
  fiscal_year INT NULL,
  file_name VARCHAR(255) NULL,
  file_path VARCHAR(255) NULL,
  description TEXT NULL,
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE budget_calendar (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  fiscal_year INT NULL,
  due_date DATE NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'upcoming',
  description TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE activity_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(80) NOT NULL,
  entity VARCHAR(80) NULL,
  entity_id INT NULL,
  details TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE feedback (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NULL,
  email VARCHAR(190) NULL,
  subject VARCHAR(200) NULL,
  message TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE backups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  size VARCHAR(40) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  report_type VARCHAR(80) NULL,
  fiscal_year INT NULL,
  generated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  parameters TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET FOREIGN_KEY_CHECKS = 1;
```

### Step 4 — Create the administrator account

Do **not** insert a plain-text password. Generate a bcrypt hash in PHP. Create a temporary file `make-admin.php` in the web root:

```php
<?php
// TEMPORARY FILE - delete after use.
$email = 'admin@lipa.gov.ph';
$plain = 'ChangeThisPassword123!';
$hash  = password_hash($plain, PASSWORD_BCRYPT, ['cost' => 10]);
echo "Hash: " . $hash . "<br>";
echo "Length: " . strlen($hash);
```

Upload it, visit `https://your-site.infinityfreeapp.com/make-admin.php`, copy the hash, then run this in phpMyAdmin's SQL tab (replace `THE_HASH`):

```sql
INSERT INTO users (name, email, password_hash, role)
VALUES ('City Budget Administrator', 'admin@lipa.gov.ph', 'THE_HASH', 'admin');
```

**Delete `make-admin.php` immediately.** Anyone who finds it can create an administrator account.

### Step 5 — Create the project folder structure

Upload via FTP (FileZilla) or the control panel's **File Manager** into `htdocs/`:

```
htdocs/
├── index.php
├── about.php
├── faq.php
├── departments.php
├── projects.php
├── documents.php
├── timeline.php
├── analytics.php
├── reports.php
├── feedback.php
├── login.php
├── logout.php
├── config/
│   └── database.php
├── includes/
│   ├── auth.php
│   ├── header.php
│   ├── footer.php
│   ├── sidebar.php
│   └── functions.php
├── admin/
│   ├── index.php
│   ├── budget-records.php
│   ├── expenditures.php
│   ├── departments.php
│   ├── projects.php
│   ├── documents.php
│   ├── calendar.php
│   ├── feedback.php
│   ├── logs.php
│   └── settings.php
├── api/
│   ├── stats.php
│   └── chart-data.php
└── assets/
    ├── css/glass.css
    └── js/app.js
```

### Step 6 — Write the database connection

`config/database.php`:

```php
<?php
// Fill in the values from your InfinityFree control panel.
define('DB_HOST', 'sqlXXX.infinityfree.com');
define('DB_NAME', 'if0_38123456_lipa');
define('DB_USER', 'if0_38123456');
define('DB_PASS', 'your-database-password');

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }
    return $pdo;
}
```

Three things matter here. `ERRMODE_EXCEPTION` makes failures visible instead of silent. `EMULATE_PREPARES => false` uses real server-side prepared statements, which is what protects you from SQL injection. `charset=utf8mb4` handles the peso sign and Filipino characters correctly.

**Never commit this file to a public repository.** On InfinityFree it lives only on the server.

### Step 7 — Write the authentication guard

`includes/auth.php`:

```php
<?php
if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function require_admin(): void {
    if (empty($_SESSION['user_id'])) {
        header('Location: /login.php');
        exit;
    }
}

function current_user(): ?array {
    if (empty($_SESSION['user_id'])) return null;
    $stmt = db()->prepare('SELECT id, name, email, role FROM users WHERE id = ?');
    $stmt->execute([$_SESSION['user_id']]);
    return $stmt->fetch() ?: null;
}

function csrf_token(): string {
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function check_csrf(): void {
    $sent = $_POST['csrf'] ?? '';
    if (!hash_equals($_SESSION['csrf'] ?? '', $sent)) {
        http_response_code(419);
        exit('Session expired. Please reload the page.');
    }
}
```

Every file inside `admin/` must begin with:

```php
<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../includes/auth.php';
require_admin();
```

That single call replaces the Next.js layout guard. If the session is missing, the browser is redirected before any HTML is produced.

### Step 8 — Write the login handler

`login.php` (the form posts to itself):

```php
<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/includes/auth.php';

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_csrf();
    $email = trim($_POST['email'] ?? '');
    $pass  = $_POST['password'] ?? '';

    $stmt = db()->prepare('SELECT id, name, password_hash FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if ($user && password_verify($pass, $user['password_hash'])) {
        session_regenerate_id(true);          // prevents session fixation
        $_SESSION['user_id']   = $user['id'];
        $_SESSION['user_name'] = $user['name'];
        header('Location: /admin/index.php');
        exit;
    }
    $error = 'Invalid email or password.';
    usleep(400000);                            // slows brute-force attempts
}
?>
```

`password_verify` is the PHP equivalent of the bcrypt comparison the Node app performs. `session_regenerate_id(true)` is essential — without it an attacker who plants a known session ID before login can reuse it afterwards.

### Step 9 — Write one CRUD page as a template

`admin/departments.php` — list, create, edit, delete in one file:

```php
<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../includes/auth.php';
require_admin();

$pdo = db();
$errors = [];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    check_csrf();
    $action = $_POST['action'] ?? '';

    if ($action === 'delete') {
        $stmt = $pdo->prepare('DELETE FROM departments WHERE id = ?');
        $stmt->execute([(int)$_POST['id']]);
    } else {
        $name  = trim($_POST['name'] ?? '');
        $code  = trim($_POST['code'] ?? '');
        $head  = trim($_POST['head'] ?? '');
        $email = trim($_POST['contact_email'] ?? '');

        if ($name === '') $errors[] = 'Name is required.';
        if ($code === '') $errors[] = 'Code is required.';
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors[] = 'Contact email is not valid.';
        }

        if (!$errors) {
            if (!empty($_POST['id'])) {
                $stmt = $pdo->prepare(
                    'UPDATE departments SET name=?, code=?, head=?, contact_email=? WHERE id=?'
                );
                $stmt->execute([$name, $code, $head, $email, (int)$_POST['id']]);
            } else {
                $stmt = $pdo->prepare(
                    'INSERT INTO departments (name, code, head, contact_email) VALUES (?,?,?,?)'
                );
                $stmt->execute([$name, $code, $head, $email]);
            }
            header('Location: /admin/departments.php');
            exit;
        }
    }
}

$rows = $pdo->query('SELECT * FROM departments ORDER BY name')->fetchAll();
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Departments — LIPA Budget Tracker</title>
  <link rel="stylesheet" href="/assets/css/glass.css">
</head>
<body class="glass-app">
<?php include __DIR__ . '/../includes/sidebar.php'; ?>
<main class="glass-main">
  <h1>Departments</h1>

  <?php foreach ($errors as $e): ?>
    <p class="alert alert-error"><?= htmlspecialchars($e) ?></p>
  <?php endforeach; ?>

  <form method="post" class="glass-panel">
    <input type="hidden" name="csrf" value="<?= csrf_token() ?>">
    <input name="name" placeholder="Department name" required>
    <input name="code" placeholder="Code (e.g. CTO)" required>
    <input name="head" placeholder="Department head">
    <input name="contact_email" type="email" placeholder="Contact email">
    <button type="submit" class="btn-pill">Save department</button>
  </form>

  <table class="data-table">
    <thead><tr><th>Code</th><th>Name</th><th>Head</th><th></th></tr></thead>
    <tbody>
    <?php foreach ($rows as $r): ?>
      <tr>
        <td><?= htmlspecialchars($r['code']) ?></td>
        <td><?= htmlspecialchars($r['name']) ?></td>
        <td><?= htmlspecialchars($r['head'] ?? '') ?></td>
        <td>
          <form method="post" onsubmit="return confirm('Delete this department?')">
            <input type="hidden" name="csrf" value="<?= csrf_token() ?>">
            <input type="hidden" name="action" value="delete">
            <input type="hidden" name="id" value="<?= (int)$r['id'] ?>">
            <button class="btn-danger">Delete</button>
          </form>
        </td>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table>
</main>
</body>
</html>
```

Repeat this pattern for the other ten entities. The structure is identical; only the field list and the SQL change. `htmlspecialchars()` on every output is what prevents stored XSS — React gave the Node app this protection for free, but PHP will print raw HTML if you let it.

### Step 10 — Port the financial calculations

`includes/functions.php`:

```php
<?php
function remaining(float $allocated, float $spent): float {
    return $allocated - $spent;
}

function utilisation(float $allocated, float $spent): float {
    if ($allocated <= 0) return 0.0;
    return round(($spent / $allocated) * 100, 1);
}

function peso(float $amount): string {
    return '₱' . number_format($amount, 2);
}
```

These must match `lib/calc.ts` exactly, including the zero-allocation guard. If the PHP version divides by zero on a department with no budget, the dashboard will throw and the page will be blank.

### Step 11 — Port the dashboard query

The Next.js dashboard uses correlated subqueries. The MySQL version is nearly identical:

```php
$year = (int)($_GET['year'] ?? date('Y'));

$sql = "SELECT
          (SELECT COALESCE(SUM(allocated_amount),0) FROM budget_records WHERE fiscal_year = :y) AS total_budget,
          (SELECT COALESCE(SUM(amount),0) FROM expenditure_records WHERE fiscal_year = :y) AS total_spent";
$stmt = db()->prepare($sql);
$stmt->execute([':y' => $year]);
$totals = $stmt->fetch();

$remaining = remaining((float)$totals['total_budget'], (float)$totals['total_spent']);
$util      = utilisation((float)$totals['total_budget'], (float)$totals['total_spent']);
```

Use named placeholders when a value appears more than once, as with `:y` here. `COALESCE(...,0)` matters: `SUM()` over an empty set returns `NULL`, and `NULL` in arithmetic makes the whole dashboard blank.

### Step 12 — Upload and test

1. Connect with FileZilla using the FTP credentials from the welcome email.
2. Upload everything from your local project into `htdocs/`.
3. Visit `https://your-site.infinityfreeapp.com/` — the home page should load.
4. Visit `/login.php` and sign in with the account from Step 4.
5. Add a department, then a budget record, then an expenditure. Confirm the dashboard totals change.
6. Check `/admin/departments.php` on a phone — the table should scroll inside its container, not push the page wide.

### Step 13 — Secure the deployment

- Delete `make-admin.php`.
- Ensure `config/database.php` is never downloadable. It is PHP, so it executes rather than downloads, but add a `.htaccess` in `config/`:
  ```apache
  <FilesMatch "\.(php|inc)$">
    Require all denied
  </FilesMatch>
  ```
  and make sure `includes/` files are only ever `require`d, never linked.
- Set `display_errors = Off` for production and log errors instead.
- Change the default administrator password immediately after first login.
- Enable HTTPS — InfinityFree issues free SSL certificates through the control panel; activate one and force HTTPS with `.htaccess`:
  ```apache
  RewriteEngine On
  RewriteCond %{HTTPS} off
  RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
  ```

---

## 6.7 Migration effort estimate

| Work item | Effort (one developer, part-time) |
|---|---|
| MySQL schema + admin seed | 2–3 hours |
| `config`, `auth`, `functions`, shared header/sidebar/footer | 1 day |
| Login, logout, session guard, CSRF | 1 day |
| 11 CRUD pages (list/create/edit/delete) | 5–7 days |
| Public pages (9) | 3–4 days |
| Dashboard + analytics aggregation | 2 days |
| Charts (Chart.js rewrite) | 1–2 days |
| CSV/Excel export (keep client-side) | half a day |
| Reports + print CSS | 1 day |
| Feedback form + admin inbox | half a day |
| Activity logs | half a day |
| Security hardening + testing | 2 days |
| **Total** | **~3 weeks part-time** |

Compare with Option 2, which is **under an hour** and preserves every feature. That comparison should drive the decision.

---

## 6.8 Common InfinityFree pitfalls

| Problem | Cause | Fix |
|---|---|---|
| `Access denied for user` | Using the database name as the username, or missing the `if0_` prefix | Copy all four values exactly from the control panel |
| `Table doesn't exist` | Schema imported into the wrong database | Select the correct database in phpMyAdmin before running SQL |
| Blank white page | PHP fatal error with `display_errors` off | Temporarily enable errors, or check the control panel's error log |
| `419 Session expired` on every form | Session cookie not being sent | Ensure `session_start()` runs before any output, and that the `csrf` field is present |
| Login loops back to the form | `session_regenerate_id` called after output, or cookie path wrong | Call it before any `echo`; set `path => '/'` |
| Peso sign shows as `â‚±` | Connection charset not utf8mb4 | Set `charset=utf8mb4` in the DSN and `SET NAMES utf8mb4` |
| Uploads fail | Free plan file size limit | Compress PDFs; check the limit in the control panel |
| Site suspended | Resource limits exceeded | Free hosting throttles CPU; optimise queries and avoid large loops |
| `mysqldump` not found | No shell access | Export from phpMyAdmin instead |

---

## 6.9 Final recommendation

The LIPA BUDGET TRACKER you have is a working Next.js application with 13 database tables, 26 pages, 8 API route groups, verified authentication, verified CRUD, and a tested responsive glass interface. It is not a static site, and InfinityFree free hosting is a PHP-only platform. Those two facts do not reconcile.

If the requirement is simply "put it online for free", deploy the existing code to Render, Railway, Fly.io, or a school VPS — see `04-DEPLOY-NETLIFY.md` Section 4.9. You will be live today with no code changes.

If the requirement is specifically "it must be on InfinityFree", then accept that the server tier must be rewritten in PHP and MySQL, budget roughly three weeks, and follow Section 6.6. The schema, the business rules, and the design all carry over; only the runtime changes.

What you should **not** do is upload the Next.js build to InfinityFree and hope. It will not execute, and if you present it as deployed, that claim will not survive the first click.

---

**Related documents**

- `01-SYSTEM-ANALYSIS.md` — the architecture that makes this a Node.js application
- `03-DATABASE-DOCUMENTATION.md` — the verified schema translated in Section 6.6
- `04-DEPLOY-NETLIFY.md` / `05-DEPLOY-VERCEL.md` — hosting the existing app correctly
