# Ice Peaks Club V2 — Build Phases

## Overview

| Phase | Name | Goal | Prerequisite |
|---|---|---|---|
| 0 | Foundations | Repo, DB, auth skeleton | — |
| 1 | Import Engine | Migrate all legacy data | Phase 0 |
| 2 | Core Admin | Students, Groups, Attendance | Phase 1 |
| 3 | Payments | Payments, GreenInvoice, balances | Phase 2 |
| 4 | Scheduling | Lessons, Calendar, Coaches | Phase 2 |
| 5 | Trial Pipeline | Trial lessons, conversion flow | Phase 2 |
| 6 | Public Forms | Registration, health declaration | Phase 2 |
| 7 | Reports | Income, attendance, coach hours | Phase 3–4 |
| 8 | Security & Settings | Audit log, blocked access, settings | Phase 2 |
| 9 | Cutover | File migration, go-live, V1 sunset | All phases |

---

## Phase 0 — Foundations

**Goal:** Working skeleton that CI can run against.

### Tasks
- [ ] Init monorepo (`apps/api`, `apps/web`, `packages/db`, `packages/types`)
- [ ] Configure TypeScript across all packages
- [ ] Set up Prisma schema with all tables from DATABASE_SCHEMA.md
- [ ] Run first migration on local Postgres
- [ ] Set up Clerk (auth provider): dev app, webhook for role sync
- [ ] Express server: health check endpoint, Clerk JWT middleware
- [ ] React app: Vite config, Clerk `<AuthProvider>`, protected route wrapper
- [ ] GitHub Actions CI: typecheck + lint on PR
- [ ] Set up dev environment: `.env.example`, docker-compose for local Postgres

**Done when:** `GET /api/health` returns 200, admin can log in via Clerk, DB migrations apply cleanly.

---

## Phase 1 — Import Engine

**Goal:** All legacy Base44 data importable with validation and reports. This phase has no UI.

### Tasks
- [ ] `POST /api/import/dry-run` — validates batch, returns report, no writes
- [ ] `POST /api/import/run` — imports batch, returns job ID
- [ ] `GET /api/import/report/:jobId` — returns full structured report
- [ ] `POST /api/import/rollback/:jobId` — deletes all rows created by job
- [ ] ID remapping engine (idMap per entity type)
- [ ] Coach name resolution (name string → UUID)
- [ ] Attendance deduplication (keep latest by created_date)
- [ ] Chunked import support for Attendance and UserLog (>5,000 records)
- [ ] Second-pass nested FK resolution for PaymentLink
- [ ] Import all 18 entity types per MIGRATION_MAPPING.md
- [ ] Validation rules per IMPORT_STRATEGY.md
- [ ] Import report format (JSON: summary, per-entity counts, warnings, errors)
- [ ] Import scripts: `scripts/import/run-import.ts` (CLI wrapper for the API)

### Validation
- Run dry-run on full Base44 export
- Confirm all records import with zero errors (warnings acceptable)
- Confirm all legacy_ids stored
- Confirm idMap correctness by spot-checking 10 FKs per entity type

**Done when:** Full Base44 export imports in dry-run with 0 errors, then imports for real with rollback tested.

---

## Phase 2 — Core Admin

**Goal:** The daily operational screens: students, groups, attendance.

### API Endpoints
- [ ] `GET/POST/PUT/DELETE /api/students`
- [ ] `GET /api/students/:id` (full detail with attendance summary, payment summary)
- [ ] `GET/POST/PUT/DELETE /api/groups`
- [ ] `GET/POST/PUT/DELETE /api/coaches`
- [ ] `GET/POST /api/attendance` (bulk mark, per-student list)
- [ ] `GET /api/attendance/missing` (students with lesson yesterday, no record)
- [ ] `POST /api/attendance/mark-absent` (trigger daily job manually)

### Daily Job
- [ ] `node-cron`: daily at 06:00 → `markMissingAttendanceAsAbsent` (restored from V1)

### Frontend Pages
- [ ] `/students` — list with search, filter by group/status, bulk select
- [ ] `/students/:id` — detail: attendance tab, payments tab, forms tab
- [ ] `/groups` — list + edit group (schedule builder, enrollment options)
- [ ] `/coaches` — list + edit
- [ ] `/attendance` — per-group daily view, mark present/absent

**Done when:** Admin can manage students, groups, coaches, and attendance end-to-end.

---

## Phase 3 — Payments

**Goal:** Full payment visibility and balance calculation.

### API Endpoints
- [ ] `GET/POST/DELETE /api/payments` (manual payments)
- [ ] `GET /api/payments/student/:id` (all payments + GI payments for student)
- [ ] `POST /api/students/:id/calculate-balance` (restored `calculateStudentBalance`)
- [ ] `GET /api/green-invoice-payments`
- [ ] `GET/POST/PUT /api/payment-links`
- [ ] `GET/POST /api/unmatched-payments`
- [ ] `POST /webhooks/green-invoice` (restored from disabled state, with HMAC verification)

### Frontend Pages
- [ ] `/payments` — payment list, filter by student/date/method
- [ ] `/payment-links` — manage GI payment links, view received payments
- [ ] `/unmatched-payments` — review and manually assign

### Balance Calculation (restored)
- `calculateStudentBalance` logic from Section 4.3 of EXPORT_PACKAGE.md
- Now runs as a proper service function (not a serverless function)
- `payment_status = 'refunded'` is valid in V2 enum
- Expose manual recalculate button in student detail

**Done when:** Admin can record payments, calculate balances, and receive GI webhooks.

---

## Phase 4 — Scheduling

**Goal:** Lesson management, calendar, holidays.

### API Endpoints
- [ ] `GET/POST/PUT/DELETE /api/lessons`
- [ ] `POST /api/lessons/generate` (generate lessons from group schedule for a month)
- [ ] `POST /api/lessons/clear-month` (restore `clearMonthLessons`)
- [ ] `GET/POST/PUT/DELETE /api/holidays`

### Frontend Pages
- [ ] `/schedule` — weekly view, drag-and-drop lesson management
- [ ] `/calendar` — monthly calendar with lessons + holidays
- [ ] `/holidays` — manage holiday list

**Done when:** Admin can manage lessons, generate monthly schedules, and track holidays.

---

## Phase 5 — Trial Pipeline

**Goal:** Trial lesson request intake and conversion to student.

### API Endpoints
- [ ] `GET/POST/PUT /api/trial-lessons`
- [ ] `POST /api/trial-lessons/:id/convert` — convert trial to student (creates Student, sets converted_student_id FK)

### Frontend Pages
- [ ] `/trial-lessons` — pipeline board (by status), filter, bulk status update
- [ ] `/trial-lessons/:id` — detail + convert to student action

**Done when:** Admin can manage the full trial → student pipeline.

---

## Phase 6 — Public Forms

**Goal:** Public-facing registration and health declaration forms.

### Routes (no auth)
- [ ] `/registration` — basic registration form (Holon)
- [ ] `/registration/advanced` — advanced (Holon)
- [ ] `/registration/adults` — adults
- [ ] `/registration/beer-sheva` — Beer Sheva basic
- [ ] `/registration/beer-sheva/advanced` — Beer Sheva advanced
- [ ] `/registration/beer-sheva/advanced-plus`
- [ ] `/health-declaration` — health declaration form
- [ ] `/trial-health-form` — trial lesson health declaration
- [ ] `/attendance-landing` — public attendance page
- [ ] `/calendar-landing` — public calendar page

### API Endpoints (public)
- [ ] `POST /api/public/registration` — submit registration form
- [ ] `POST /api/public/health-declaration` — submit health declaration
- [ ] `POST /api/public/trial-health-form` — submit trial health form

### Signature component
- [ ] `SignaturePad` component (port from V1)
- [ ] Signature upload to R2 on submission

**Done when:** All public forms work and submit data to the new DB.

---

## Phase 7 — Reports

**Goal:** Income, attendance, and coach hours reports.

### API Endpoints
- [ ] `GET /api/reports/income` — filter by date range, group
- [ ] `GET /api/reports/attendance` — per student/group/date
- [ ] `GET /api/reports/coach-hours` — coach lesson hours by period

### Frontend Pages
- [ ] `/reports` — tabbed: income / attendance / coach hours
- [ ] Charts: recharts (same as V1)

**Done when:** All three report types render correctly against migrated data.

---

## Phase 8 — Security & Settings

**Goal:** Audit log, access control management, system settings.

### API Endpoints
- [ ] `GET /api/admin/logs` — paginated UserLog query (admin only)
- [ ] `GET/POST/DELETE /api/admin/blocked-access`
- [ ] `POST /api/admin/log-failed-login` (public endpoint, same as V1 `logFailedLogin`)
- [ ] `POST /api/admin/check-blocked` (public endpoint)
- [ ] `GET/PUT /api/admin/settings`
- [ ] `POST /api/admin/email-test` (restore `emailTest`)

### Middleware
- [ ] On every authenticated request: check `BlockedAccess` for user email
- [ ] All write operations: call `logUserAction` (internal function, not API)

### Frontend Pages
- [ ] `/settings` — admin only: system settings, blocked access management, security alerts config

**Done when:** Unauthorized logins trigger email alerts, all actions are logged, admin can manage access.

---

## Phase 9 — Cutover

**Goal:** Migrate all files, validate production data, go live.

### Steps (in order)
- [ ] Run full import in staging with production Base44 export data
- [ ] Validate staging with stakeholder spot-checks (10+ students, 5+ groups)
- [ ] Run file migration script against all 901 Base44 storage URLs
  - Download each file from Base44 (authenticated)
  - Upload to Cloudflare R2
  - Update DB record with R2 URL
  - Verify by loading URL from the new system
- [ ] Reconfigure Green Invoice webhook to point to V2
- [ ] Switch auth: Clerk Google OAuth callback URL updated
- [ ] Re-enter SystemSettings (admin_security_emails, etc.)
- [ ] Update BlockedAccess (1 record — recreate manually)
- [ ] Run final import: last delta of Base44 data (any records created since staging import)
- [ ] Freeze Base44 (read-only access)
- [ ] DNS / routing: point users to V2
- [ ] Monitor: check error logs, GI webhook, attendance job for 48h
- [ ] Sunset Base44: confirm no active dependencies

**Done when:** V2 is live with all data, all integrations active, V1 is decommissioned.

---

## What is NOT being rebuilt

| V1 Feature | Decision |
|---|---|
| `MonthlyPricing` entity | Dropped — 0 records, superseded |
| `recalculateAllBalances` (GI-only mode) | Not restored — manual mode + calculateStudentBalance is sufficient |
| `fixExistingPayments` | Not restored — UnmatchedPayment review UI replaces it |
| Base44 SDK | Replaced by Prisma + standard Node.js |
| Deno runtime | Replaced by Node.js 20 |
| Base44 serverless functions | Replaced by Express routes + node-cron jobs |
