# Ice Peaks Club — V2 System Architecture

**Status:** Phase 0 — planning only, no application code  
**Scope:** Students, Groups, Seasons, Billing, Payments, Charges, Documents, Attendance

---

## Design Principles

1. **Season-first** — every operational record belongs to a season. Pricing, enrollment, and scheduling are always season-scoped.
2. **Billing is explicit** — what a student owes is derived from structured charge records, not manual status fields.
3. **Documents are first-class** — files are stored in a unified document table, not as scattered URL fields on student rows.
4. **No denormalization for convenience** — `full_name`, `student_name`, stored computed strings are computed at query time or in the application layer.
5. **FK integrity everywhere** — coach references use UUIDs, not name strings. Every relationship is enforced at the database level.
6. **Separation of concerns** — billing (what is owed), payments (what was received), and allocation (linking the two) are three distinct concepts, not one `payment_status` field.

---

## Tech Stack

### Frontend

| Concern | Choice | Notes |
|---|---|---|
| Framework | React 18 + Vite | Continuity with V1 |
| UI components | shadcn/ui + Tailwind CSS | Continuity with V1 |
| Routing | react-router-dom v6 | |
| Server state | @tanstack/react-query | Replaces Base44 SDK data layer |
| Auth client | Clerk React SDK | |
| Rich text | react-quill | For notes/descriptions |
| Charts | recharts | For reports |
| DnD | @hello-pangea/dnd | Schedule builder |
| Dates | date-fns | |

### Backend

| Concern | Choice | Notes |
|---|---|---|
| Runtime | Node.js 20 LTS | Replaces Deno |
| Language | TypeScript | Strict mode |
| Framework | Express | Minimal, explicit |
| ORM | Prisma | Type-safe, migration-managed |
| Auth | Clerk backend SDK | JWT middleware |
| File storage | Cloudflare R2 (S3-compatible) | Replaces Base44 private storage |
| Email | Resend | Replaces Base44 Core.SendEmail |
| Scheduled jobs | node-cron | Daily attendance automation |
| Validation | zod | Request body validation |

### Database

PostgreSQL 16. No NoSQL. All relationships enforced with foreign keys.

### Infrastructure

| Layer | Choice |
|---|---|
| API hosting | Railway (Node.js) |
| Frontend hosting | Vercel |
| File storage | Cloudflare R2 |
| Database | Supabase (managed PostgreSQL) |
| CI | GitHub Actions |

---

## Domain Model

The eight domains and how they relate:

```
Season
  └── GroupSeason  (a Group running within a Season)
        ├── PricingPlan  (what enrollment costs in this GroupSeason)
        ├── Lesson       (individual lesson instances)
        └── Enrollment   (a Student in this GroupSeason)
              ├── Charge         (what the student owes, per period)
              └── PaymentAllocation ←── Payment  (money received)

Student
  ├── Enrollment     (→ GroupSeason)
  ├── Attendance     (→ Lesson)
  ├── Document       (registration forms, ID copies, medical certs)
  └── HealthDeclaration  (medical form — separate from generic documents)
```

### Season

The temporal container for all operational data. A season has a name (e.g., "2025–2026"), a start date, and an end date. Groups, pricing, and enrollment are all scoped to a season.

Base44 had no season concept — pricing was anchored to "joining month" as a workaround. In V2, seasons are explicit.

### Group

A persistent training group definition (name, category, locations it operates in). Groups survive across seasons. The Group entity carries no schedule or pricing — those belong to GroupSeason.

### GroupSeason

The operational instance of a Group within a Season. This is where:
- The weekly schedule lives (days, times, locations, coaches)
- Enrollment options are defined (e.g., "2 days/week", "3 days/week")
- Lessons are generated from

### Enrollment

The record of a Student joining a GroupSeason under a specific enrollment option and pricing track. Enrollment is the source of truth for billing — charges are derived from it.

### PricingPlan

A lookup table: `(group_season_id, enrollment_option, joining_month) → cost`. Three cost columns: monthly full price, monthly direct debit, annual one-time. Replaces `AnnualEnrollmentPricing`.

### Charge

A single billing line item against an enrollment: "Month of October 2025, ₪450". Charges are generated (manually or automatically) from enrollment + pricing plan. They carry a status: `pending`, `paid`, `partially_paid`, `waived`, `overdue`.

### Payment

Money actually received from a student or their guardian. A payment may cover multiple charges. Payments are linked to charges through `PaymentAllocation`.

### PaymentAllocation

The bridge between a Payment and a Charge. One payment can be split across multiple charges; one charge can be covered by multiple payments. The allocation amount on each side must sum correctly.

### Document

A unified entity for any file attached to a student: registration form, health declaration scan, ID copy, medical certificate, signed waiver. Replaces the scattered URL fields on the Student row in V1. Each document has a type, storage URL, upload status, and who uploaded it.

`HealthDeclaration` is separate from `Document` because it carries structured medical data (medications, conditions, emergency contacts, digital signature), not just a file URL.

### Attendance

Per-student per-lesson presence record. Uniqueness is enforced at the database level on `(student_id, lesson_id)`. In V1, deduplication was done only in the frontend.

---

## Auth & Roles

| Role | How assigned | Access |
|---|---|---|
| `admin` | Clerk `publicMetadata.role = 'admin'` | Everything including Settings, logs |
| `employee` | Clerk `publicMetadata.role = 'employee'` | Full app, no Settings |
| No role or unrecognized email | — | Blocked; security alert sent |

Session inactivity timeout: 60 minutes (warn at 55). Implemented client-side via React context.

Blocked email/IP: stored in `blocked_access` table. Checked by middleware on every authenticated request.

---

## Key Improvements Over Base44

| Base44 Problem | V2 Solution |
|---|---|
| No season concept — "joining month" used as workaround | `Season` is a first-class entity; pricing and enrollment are season-scoped |
| `payment_status` + `debt_amount` set manually | `Charge` records derived from enrollment; `PaymentAllocation` tracks what covers what |
| `refunded` removed from enum but returned by function | Enum and all callers are consistent |
| Coaches stored as name strings — no referential integrity | `Coach` table with UUID PKs; all references use `coach_id` FK |
| Attendance uniqueness enforced only in frontend | DB unique constraint on `(student_id, lesson_id)` |
| 4+ URL fields scattered on Student row | Unified `documents` table with one row per file |
| `full_name` stored and kept in sync manually | Computed in application layer; never stored |
| `TrialLesson.converted_to_student` is a boolean flag, no FK | Optional `converted_student_id` FK to Student |
| `MonthlyPricing` entity with 0 records — dead schema | Not migrated |
| 6 backend functions left as disabled stubs | Functions are either restored or deleted; no stubs |
| `PaymentLink.payments_received[]` has nested FKs in a JSON blob | `payment_allocations` table with proper FKs |

---

## Monorepo Layout

```
ice-peaks-v2/
├── apps/
│   ├── api/                # Express + TypeScript
│   │   ├── src/
│   │   │   ├── routes/     # One file per domain
│   │   │   ├── services/   # Business logic (billing calc, file upload, etc.)
│   │   │   ├── jobs/       # node-cron scheduled tasks
│   │   │   ├── middleware/ # auth, role check, request logging
│   │   │   └── webhooks/   # Green Invoice webhook handler
│   │   └── tsconfig.json
│   └── web/                # React + Vite
│       ├── src/
│       │   ├── pages/
│       │   ├── components/
│       │   └── lib/        # API client, query hooks
│       └── vite.config.ts
├── packages/
│   ├── db/                 # Prisma schema + migrations
│   │   ├── schema.prisma
│   │   └── migrations/
│   └── types/              # Shared TypeScript types (Zod schemas)
├── scripts/
│   ├── import/             # Legacy data import CLI
│   └── migrate-files/      # Base44 → R2 file migration
├── .github/workflows/
└── package.json            # npm workspaces root
```
