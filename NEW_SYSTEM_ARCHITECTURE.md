# Ice Peaks Club V2 — System Architecture

## Goals

- Replace Base44 BaaS with a self-hosted, fully owned stack
- Import-first: all legacy data migrates cleanly before the system goes live
- Proper relational integrity (Base44 had none on coach references)
- No platform lock-in — all infrastructure is standard open-source tooling

---

## Tech Stack

### Frontend
| Layer | Choice | Reason |
|---|---|---|
| Framework | React 18 + Vite | Same as V1 — no retraining |
| Styling | Tailwind CSS + shadcn/ui | Same as V1 |
| Routing | react-router-dom v6 | Same as V1 |
| State / fetching | @tanstack/react-query | Same as V1 — drop Base44 SDK calls |
| Auth client | Clerk (React SDK) | Replaces Base44 Google OAuth |
| Icons | lucide-react | Same as V1 |
| Other | date-fns, framer-motion, recharts, react-quill, @hello-pangea/dnd | Carry over from V1 |

### Backend
| Layer | Choice | Reason |
|---|---|---|
| Runtime | Node.js 20 (LTS) | Replaces Deno — broader ecosystem |
| Framework | Express + TypeScript | Simple, explicit, no magic |
| API style | REST (JSON) | Straightforward, easy to test |
| Auth server | Clerk (Backend SDK) | JWT verification middleware |
| Job scheduler | node-cron | Replaces Base44 daily automation |
| Email | Resend (SDK) | Replaces `base44.integrations.Core.SendEmail` |
| File storage | Cloudflare R2 (S3-compatible) | Replaces Base44 private storage |

### Database
| Layer | Choice | Reason |
|---|---|---|
| Engine | PostgreSQL 16 | Relational, proper FKs, replaces NoSQL Base44 |
| ORM | Prisma | Type-safe schema, migrations, easy seeding |
| Connection | Supabase (managed Postgres) or self-hosted | Both work with Prisma |

### Infrastructure
| Concern | Choice |
|---|---|
| Hosting (backend) | Railway or Render (Node.js) |
| Hosting (frontend) | Vercel or Cloudflare Pages |
| File storage | Cloudflare R2 |
| Database | Supabase or Railway PostgreSQL |
| CI/CD | GitHub Actions |

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                              │
│   React 18 + Vite + shadcn/ui                               │
│   Clerk <AuthProvider> wraps all admin routes               │
│   Public routes (registration forms, landing pages) open    │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTPS REST API
                         ▼
┌─────────────────────────────────────────────────────────────┐
│              Express API Server (Node.js / TS)              │
│                                                             │
│  /api/students        /api/groups         /api/lessons      │
│  /api/payments        /api/attendance     /api/trial        │
│  /api/import          /api/reports        /api/admin        │
│  /webhooks/green-invoice                                     │
│                                                             │
│  Middleware: Clerk JWT auth, role check, request logging    │
│  Jobs: node-cron (daily attendance, monthly payment check)  │
└────────────────────────┬────────────────────────────────────┘
                         │ Prisma ORM
                         ▼
┌──────────────────────────────────────┐
│         PostgreSQL (Supabase)        │
│  Full relational schema              │
│  Coach FK (replaces name strings)    │
│  Proper constraints + indexes        │
└──────────────────────────────────────┘

                    ┌──────────────────┐
                    │  Cloudflare R2   │
                    │  (file storage)  │
                    │  Migrated files  │
                    │  from Base44     │
                    └──────────────────┘

                    ┌──────────────────┐
                    │  Green Invoice   │
                    │  (external SaaS) │
                    │  Webhook re-     │
                    │  pointed to V2   │
                    └──────────────────┘
```

---

## Auth & Roles

| Role | How set | Access |
|---|---|---|
| `admin` | Clerk `publicMetadata.role = 'admin'` | Full system including Settings, logs |
| `employee` | Clerk `publicMetadata.role = 'employee'` | Full app, no Settings |
| No role / unknown email | — | Blocked, security alert emailed |

Session timeout: 60 minutes inactivity. Warning at 55 minutes (same as V1, implemented client-side).

Blocked access: stored in DB `blocked_access` table; checked via middleware on every authenticated request.

---

## Key Improvements Over V1

| V1 Problem | V2 Fix |
|---|---|
| Coaches stored as name strings, no FK integrity | `Coach` table with UUID PKs; all references use `coach_id` |
| `payment_status = 'refunded'` removed from enum but still returned by function | Enum and function stay in sync; `refunded` is a valid status |
| Attendance deduplication only in frontend | Unique constraint on `(student_id, lesson_date)` in DB |
| No FK from `TrialLesson` to resulting `Student` | Optional `converted_student_id` FK added |
| 6 disabled backend functions left as dead stubs | Functions either restored or deleted — no dead stubs |
| Green Invoice webhook disabled | Restored with proper secret verification |
| Base44 storage URLs baked into records | All URLs point to R2; migration script rewrites them |
| `full_name` is a stored denormalized field kept manually in sync | Computed as `first_name || ' ' || last_name` via DB generated column |
| `MonthlyPricing` entity with 0 records | Not migrated — documented as dropped |

---

## Monorepo Structure

```
ice-peaks-v2/
├── apps/
│   ├── api/          # Express + TypeScript backend
│   └── web/          # React + Vite frontend
├── packages/
│   ├── db/           # Prisma schema + migrations + seed
│   └── types/        # Shared TypeScript types
├── scripts/
│   ├── import/       # Legacy data import scripts
│   └── migrate-files/ # Base44 → R2 file migration
├── docs/             # This folder (architecture docs)
└── package.json      # npm workspaces root
```

---

## Environments

| Env | Purpose |
|---|---|
| `development` | Local dev with local Postgres |
| `staging` | Staging DB with real migrated data (dry-run validated) |
| `production` | Live system — no Base44 dependency |
