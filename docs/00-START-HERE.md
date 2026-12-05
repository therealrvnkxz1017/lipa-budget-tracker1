# LIPA BUDGET TRACKER — DELIVERABLES INDEX

Start here. This folder contains the complete audit, the SQLite → PostgreSQL migration, the Render + Neon deployment guide, the Chapter 3 documentation and the test report for the LIPA Budget Tracker.

> **Important — read this first.** The application has been migrated from **SQLite (`better-sqlite3`) to PostgreSQL (Neon)** so that it can run on **Render Free**, which has no persistent disk. Documents `01`–`12` describe the original SQLite-era baseline (audit, defects, Chapter 3 documentation, and the first test report) and remain accurate as a description of the application's features and design. Documents `13`–`16` describe the migration and the current deployment. Where the two disagree on *storage*, the PostgreSQL documents win.

## The website

| File | What it is |
|---|---|
| `LIPA-BUDGET-TRACKER-POSTGRES-RENDER.zip` | The complete updated website, PostgreSQL edition. Unzip, `npm install`, set `DATABASE_URL` and `AUTH_SECRET`, then `npm run build` and `npm run start`. The schema is created automatically on first connection; only the administrator account is seeded. |
| `README.md` (in the project root) | The current, authoritative setup and deployment guide. |

## Documents, in the order you should read them

### Part A — Current: PostgreSQL + Render (read these for deployment)

| # | File | What it covers |
|---|---|---|
| 13 | `13-RENDER-NEON-DEPLOYMENT.md` | Step-by-step: create a Neon project, push to GitHub, deploy on Render Free (Blueprint or manual), verify the first run, understand redeploy/restart and Free-plan behaviour, custom domain, troubleshooting, environment-variable appendix. |
| 14 | `14-MIGRATION-GUIDE.md` | The technical migration: why SQLite failed on Render, the `pg` rewrite, the `toPg()` placeholder shim, the type parsers that kept the UI unchanged, the schema translation, the SQLite-isms that were rewritten, async conversion, JSONB backups, the init/check/import scripts, security hardening, verification and rollback. |
| 15 | `15-FILES-CHANGED.md` | Every file modified, added and removed, with the reason for each. Also lists what was deliberately **not** changed (no CSS, no colours, no layout, no navigation, no feature). |
| 16 | `16-TESTING-REPORT.md` | 92 executed tests with real PASS/FAIL results against PostgreSQL 15.20, including the negative tests and the two genuine defects found and fixed during testing, plus an explicit "what was not tested" section. |

### Part B — Baseline audit and Chapter 3 documentation (SQLite era)

These remain valid as a description of the application's features, design, data model and academic documentation. They describe the original SQLite storage.

| # | File | What it covers |
|---|---|---|
| 1 | `01-SYSTEM-ANALYSIS.md` | What the site is: stack, architecture, pages, components, dependencies, database, auth, and a register of the 15 defects found. |
| 2 | `02-FEATURE-AUDIT-40.md` | All 40 proposed features, each marked fully implemented / partially implemented / missing / not working, with the file that implements it. |
| 3 | `03-DATABASE-DOCUMENTATION.md` | The 13 real tables, every column and type, primary and foreign keys, indexes, relationships, and recommended improvements kept separate from what exists. (The PostgreSQL types are in `14-MIGRATION-GUIDE.md` §5 and in `db/schema.sql`.) |
| 4 | `04-DEPLOY-NETLIFY.md` | Netlify tutorial and the SQLite persistence problem. Historical; Render + Neon is now the recommended path. |
| 5 | `05-DEPLOY-VERCEL.md` | Vercel tutorial and the same persistence problem. Historical. |
| 6 | `06-INFINITYFREE-COMPATIBILITY.md` | Why the Node app cannot run on InfinityFree, and a PHP + MySQL migration path if it were ever required. Historical. |
| 7 | `07-CHAPTER-3.2.1-FLOWCHART.md` | System flowchart with standard symbols, narrative walkthrough, Mermaid source, and a traceability table mapping each shape to a source file. |
| 8 | `08-CHAPTER-3.2.2-PSEUDOCODE.md` | Language-independent pseudocode for every major procedure, with a worked financial example. |
| 9 | `09-CHAPTER-3.2.3-ERD.md` | Crow's Foot ERD, all 13 entities with attributes and keys, 8 relationships, referential actions, and Mermaid source. |
| 10 | `10-CHAPTER-3.2.4-UML-USECASE.md` | Use case diagram with 2 actors, 12 public and 14 admin use cases, include relationships, narratives, and both Mermaid and PlantUML source. |
| 11 | `11-TESTING-REPORT.md` | 62 executed test cases from the original audit, plus the defect status table and honest Not Tested / Blocked entries. Superseded for the PostgreSQL edition by `16-TESTING-REPORT.md`. |
| 12 | `12-README-SETUP.md` | Original setup guide. Superseded by the project-root `README.md`. |

## Diagrams

`images/` contains the rendered PNGs used in the Chapter 3 documents plus their editable sources:

| File | Diagram |
|---|---|
| `flowchart.png` / `flowchart.mmd` | System flowchart |
| `erd.png` / `erd.mmd` | Entity relationship diagram |
| `usecase.png` / `usecase.mmd` | UML use case diagram |

## The short version

The site is a working Next.js 14 application with a Liquid Glass design and 38 of 40 features fully implemented. It was **not** rebuilt and its design was **not** changed.

**Part A of the work (baseline audit).** 15 defects were identified and 11 were fixed and re-verified, including a credential leak on the login page, missing rate limiting, and a filter bug where an amount of `0` was ignored. Next.js was patched to 14.2.35, the production build was verified, and every page was tested at desktop, tablet and mobile widths.

**Part B of the work (this migration).** The application originally stored its data in an embedded SQLite file. That requires a persistent disk, which **Render Free does not provide** — the old code crashed at startup with `EACCES: permission denied, mkdir '/var/data'`. The data layer was therefore migrated to **PostgreSQL on Neon**, reached over `DATABASE_URL`:

- `better-sqlite3` replaced by `pg` (node-postgres).
- All queries converted from synchronous to asynchronous.
- A `toPg()` compatibility shim converts legacy `?` placeholders to `$n`, so existing SQL strings kept working.
- Type parsers restore SQLite's exact output shapes, so **no UI component needed editing**.
- A 13-table `db/schema.sql` recreates every table, constraint and index, and is applied automatically on first connection.
- Backups now store a JSON snapshot in `backups.data` (`JSONB`) instead of copying a file to disk.
- A safe, transactional, column-aware importer migrates any existing SQLite data.

The result runs on **Render Free + Neon Free** with no persistent disk, survives redeploys and restarts, and preserves every page, feature, colour, font and layout. The full evidence is in `16-TESTING-REPORT.md`.

## Fastest path to a running deployment

1. Create a Neon project and copy the **pooled** connection string.
2. Push the project to GitHub (`.env` is already git-ignored).
3. On Render, create a Blueprint from `render.yaml` (or a Web Service with build `npm install && npm run build` and start `npm run start`).
4. Set `DATABASE_URL` to the Neon string. Let Render generate `AUTH_SECRET`.
5. Deploy, open the URL, and log in with the seeded administrator.
6. **Change the administrator password immediately** from Admin → Settings.

Full detail, including verification steps and troubleshooting, is in `13-RENDER-NEON-DEPLOYMENT.md`.
