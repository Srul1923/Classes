# Ice Peaks Club — V2 Database Schema

**Engine:** PostgreSQL 16  
**ORM:** Prisma  
**Scope:** Students, Groups, Seasons, Billing, Payments, Charges, Documents, Attendance

All tables include `id` (UUID PK), `created_at`, `updated_at`.  
Import-facing tables also include `legacy_id` (nullable string, Base44 original ID).

---

## Table of Contents

1. [Seasons & Groups](#1-seasons--groups)
2. [Students & Guardians](#2-students--guardians)
3. [Enrollment](#3-enrollment)
4. [Billing — Charges](#4-billing--charges)
5. [Payments & Allocations](#5-payments--allocations)
6. [Documents & Health Declarations](#6-documents--health-declarations)
7. [Scheduling & Attendance](#7-scheduling--attendance)
8. [Trial Pipeline](#8-trial-pipeline)
9. [Security & Audit](#9-security--audit)
10. [Indexes](#10-indexes)
11. [What is Not in This Schema](#11-what-is-not-in-this-schema)

---

## 1. Seasons & Groups

### `seasons`

The top-level time container. All operational records belong to a season.

```prisma
model Season {
  id          String   @id @default(uuid())
  legacy_id   String?  @unique

  name        String   // e.g. "2025–2026"
  start_date  DateTime @db.Date
  end_date    DateTime @db.Date
  is_active   Boolean  @default(false)  // only one season active at a time

  created_at  DateTime @default(now())
  updated_at  DateTime @updatedAt

  group_seasons   GroupSeason[]

  @@map("seasons")
}
```

### `groups`

A persistent group definition. Carries identity and category only — no schedule, no pricing, no coaches. Those live on `GroupSeason`.

```prisma
model Group {
  id          String   @id @default(uuid())
  legacy_id   String?  @unique

  name        String
  description String?
  category    GroupCategory @default(ice)
  active      Boolean  @default(true)

  created_at  DateTime @default(now())
  updated_at  DateTime @updatedAt

  group_seasons GroupSeason[]

  @@map("groups")
}

enum GroupCategory { ice fitness other }
```

### `group_seasons`

A Group running in a Season. This is the operational unit: it has a schedule, coaches, enrollment options, and generates lessons and pricing.

```prisma
model GroupSeason {
  id          String   @id @default(uuid())
  legacy_id   String?  @unique

  group_id    String
  group       Group    @relation(fields: [group_id], references: [id])

  season_id   String
  season      Season   @relation(fields: [season_id], references: [id])

  // Weekly recurring schedule slots
  // [{ day_of_week, start_time, end_time, location, lesson_category }]
  // Coach assignments stored in group_season_coaches
  schedule    Json     @default("[]")

  // Enrollment options available in this group-season
  // [{ name, days_included: [day_of_week], description }]
  enrollment_options Json @default("[]")

  whatsapp_link String?
  active        Boolean @default(true)

  created_at  DateTime @default(now())
  updated_at  DateTime @updatedAt

  coaches       GroupSeasonCoach[]
  lessons       Lesson[]
  enrollments   Enrollment[]
  pricing_plans PricingPlan[]

  @@unique([group_id, season_id])
  @@map("group_seasons")
}
```

### `coaches`

```prisma
model Coach {
  id         String   @id @default(uuid())
  legacy_id  String?  @unique

  name       String
  phone      String?
  email      String?
  active     Boolean  @default(true)

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  group_season_coaches GroupSeasonCoach[]
  lesson_coaches       LessonCoach[]

  @@map("coaches")
}
```

### `group_season_coaches`

Which coaches are assigned to a GroupSeason (default assignment, overridable per lesson).

```prisma
model GroupSeasonCoach {
  group_season_id String
  coach_id        String
  group_season    GroupSeason @relation(fields: [group_season_id], references: [id])
  coach           Coach       @relation(fields: [coach_id], references: [id])

  @@id([group_season_id, coach_id])
  @@map("group_season_coaches")
}
```

---

## 2. Students & Guardians

### `students`

Core student record. Personal and identity data only — no payment status, no debt amounts, no file URLs. Those belong to their own tables.

```prisma
model Student {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  first_name  String
  last_name   String
  // full_name is NOT stored — computed as first_name || ' ' || last_name in queries

  phone       String?
  email       String?
  gender      Gender?
  birth_date  DateTime? @db.Date
  id_number   String?   // Israeli ID (teudat zehut) — stored for Nivheret group

  status      StudentStatus @default(active)
  notes       String?

  // Green Invoice CRM reference — external ID, survives migration
  green_invoice_customer_id String?

  // Raw online registration JSON, preserved verbatim from submission
  online_registration_data Json?

  created_at  DateTime @default(now())
  updated_at  DateTime @updatedAt

  guardians       StudentGuardian[]
  enrollments     Enrollment[]
  attendances     Attendance[]
  documents       Document[]
  health_declarations HealthDeclaration[]
  payments        Payment[]

  @@map("students")
}

enum Gender        { male female }
enum StudentStatus { active archived }
```

### `guardians`

A guardian (parent, legal contact) can be linked to more than one student (siblings).

```prisma
model Guardian {
  id         String  @id @default(uuid())

  full_name  String
  phone      String
  email      String?
  relationship String?  // e.g. "אמא", "אבא", "סבתא"

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  students StudentGuardian[]

  @@map("guardians")
}

model StudentGuardian {
  student_id  String
  guardian_id String
  is_primary  Boolean @default(false)

  student     Student  @relation(fields: [student_id], references: [id])
  guardian    Guardian @relation(fields: [guardian_id], references: [id])

  @@id([student_id, guardian_id])
  @@map("student_guardians")
}
```

---

## 3. Enrollment

A student's participation in a specific GroupSeason under a specific enrollment option and pricing track. This is the contract that drives billing.

```prisma
model Enrollment {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  student_id      String
  student         Student     @relation(fields: [student_id], references: [id])

  group_season_id String
  group_season    GroupSeason @relation(fields: [group_season_id], references: [id])

  enrollment_option String?   // Matches GroupSeason.enrollment_options[].name

  pricing_track PricingTrack @default(monthly_full_price)

  // The month this student joined — used to look up the correct PricingPlan row
  joining_month Int   // 1–12
  joining_year  Int

  // Discount applied to this enrollment (affects charge generation)
  discount_amount Float?  @default(0)
  discount_reason String?

  status EnrollmentStatus @default(active)
  notes  String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  charges Charge[]

  @@map("enrollments")
}

enum PricingTrack    { monthly_full_price monthly_direct_debit annual_full_payment }
enum EnrollmentStatus { active paused cancelled completed }
```

### `pricing_plans`

The cost lookup table for a GroupSeason. One row per (group_season, enrollment_option, joining_month) combination.

```prisma
model PricingPlan {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  group_season_id        String
  group_season           GroupSeason @relation(fields: [group_season_id], references: [id])

  enrollment_option      String?   // null = applies to all options
  joining_month          Int       // 1–12
  joining_year           Int?      // null = applies to any year

  monthly_full_price          Float
  monthly_direct_debit_price  Float
  annual_full_payment_price   Float

  notes String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("pricing_plans")
}
```

---

## 4. Billing — Charges

A `Charge` is a single billing line item against an enrollment for a specific period. Charges are generated from enrollment + pricing plan. They represent what the student *owes*, not what was paid.

```prisma
model Charge {
  id         String  @id @default(uuid())

  enrollment_id String
  enrollment    Enrollment @relation(fields: [enrollment_id], references: [id])

  type        ChargeType
  description String     // e.g. "דמי חוג — אוקטובר 2025"

  // The period this charge covers (for monthly charges)
  period_year  Int?
  period_month Int?   // 1–12

  amount_due   Float
  amount_paid  Float  @default(0)  // updated by PaymentAllocation triggers / service layer
  status       ChargeStatus @default(pending)

  due_date     DateTime? @db.Date
  waived_at    DateTime?
  waived_by    String?   // user email
  waive_reason String?

  notes String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  payment_allocations PaymentAllocation[]

  @@map("charges")
}

enum ChargeType {
  monthly_fee
  annual_fee
  registration_fee
  trial_fee
  equipment_fee
  other
}

enum ChargeStatus {
  pending
  partially_paid
  paid
  overdue
  waived
}
```

---

## 5. Payments & Allocations

### `payments`

Money actually received. A payment is not linked directly to a charge — the link goes through `PaymentAllocation`. An unallocated payment is a credit.

```prisma
model Payment {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  student_id String
  student    Student @relation(fields: [student_id], references: [id])

  amount          Float     // Always positive
  payment_date    DateTime  @db.Date
  method          PaymentMethod
  reference       String?   // Cheque number, bank transfer ref, GI document number
  description     String?

  // Green Invoice integration fields
  green_invoice_document_id   String?
  green_invoice_customer_id   String?
  green_invoice_document_type GIDocumentType?
  green_invoice_document_url  String?   // Hosted by GI — stays valid after migration

  source PaymentSource @default(manual)

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  allocations PaymentAllocation[]

  @@map("payments")
}

enum PaymentMethod  { cash bank_transfer credit_card cheque direct_debit other }
enum PaymentSource  { manual green_invoice_webhook }
enum GIDocumentType { invoice receipt quote credit_invoice }
```

### `payment_allocations`

Links a Payment to a Charge. One payment can cover multiple charges; one charge can be covered by multiple payments.

```prisma
model PaymentAllocation {
  id String @id @default(uuid())

  payment_id String
  payment    Payment @relation(fields: [payment_id], references: [id])

  charge_id  String
  charge     Charge  @relation(fields: [charge_id], references: [id])

  amount Float  // Portion of the payment applied to this charge

  created_at DateTime @default(now())

  @@map("payment_allocations")
}
```

**Derived balance:** A student's balance is computed as:
```
total_charges_due - total_charges_paid
```
Where `charges_paid` = sum of `PaymentAllocation.amount` linked to that student's charges. This is never stored — it is always computed.

### `payment_links`

Green Invoice payment links shared with parents.

```prisma
model PaymentLink {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  name                  String
  url                   String?   // GI-hosted — stays valid
  green_invoice_link_id String?
  amount                Float?
  status                PaymentLinkStatus @default(active)

  // Raw GI webhook payloads received via this link
  // Each entry: { payer_name, payer_phone, amount_paid, invoice_number,
  //               green_invoice_document_id, payment_date, assigned_to_student_id }
  receipts Json @default("[]")

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("payment_links")
}

enum PaymentLinkStatus { active inactive }
```

### `unmatched_payments`

Green Invoice webhook payloads that could not be automatically matched to a student.

```prisma
model UnmatchedPayment {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  raw_payload       Json
  reason            UnmatchedReason
  status            UnmatchedStatus   @default(pending)
  potential_matches String[]          // Student UUIDs

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("unmatched_payments")
}

enum UnmatchedReason {
  no_match
  multiple_matches
  no_identifying_info
  no_transactions
  error
}
enum UnmatchedStatus { pending resolved }
```

---

## 6. Documents & Health Declarations

### `documents`

A unified table for any file attached to a student. Replaces `registration_form_url`, `id_copy_url`, `medical_certificate_url`, and similar fields that were scattered across the Student row in Base44.

```prisma
model Document {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  student_id      String?
  student         Student? @relation(fields: [student_id], references: [id])

  trial_request_id String?
  trial_request    TrialRequest? @relation(fields: [trial_request_id], references: [id])

  type        DocumentType
  status      DocumentStatus @default(pending)

  storage_url String?   // R2 URL (null until uploaded)
  file_name   String?
  mime_type   String?
  size_bytes  Int?

  uploaded_at DateTime?
  uploaded_by String?   // user email

  notes String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("documents")
}

enum DocumentType {
  registration_form
  health_declaration_scan
  medical_certificate
  id_copy
  signed_waiver
  other
}

enum DocumentStatus {
  pending    // requested but not yet uploaded
  received   // uploaded, awaiting review
  approved
  rejected
}
```

### `health_declarations`

Structured medical declaration data. Kept separate from `documents` because it carries sensitive structured fields (conditions, medications, emergency contacts, digital signatures) that need to be queried, not just stored as a file.

```prisma
model HealthDeclaration {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  student_id String?
  student    Student? @relation(fields: [student_id], references: [id])

  // Identity (may differ from student record if submitted by parent)
  declared_name  String
  birth_date     DateTime? @db.Date
  phone          String
  address        String?

  medical_conditions Json @default("{}")
  // {
  //   head_injury: boolean,
  //   loss_of_consciousness: boolean,
  //   eye_problems: boolean,
  //   heart_problems: boolean,
  //   asthma: boolean,
  //   bone_joint_problems: boolean,
  //   other: string | null
  // }

  current_medications Json @default("[]")
  // [{ medication_name, dosage, reason }]

  emergency_contact Json?
  // { name, phone, relationship }

  // Digital signatures — R2 URLs after migration
  signature_url        String?
  parent_signature_url String?

  // Full raw form submission — preserved for legal purposes
  raw_form_data Json?

  // Matching to student record
  match_status     HealthDeclarationMatchStatus @default(pending)
  match_confidence Float?
  potential_matches String[]  // Student UUIDs

  notes String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("health_declarations")
}

enum HealthDeclarationMatchStatus {
  pending
  auto_matched
  manual_matched
  no_match
}
```

---

## 7. Scheduling & Attendance

### `holidays`

```prisma
model Holiday {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  name        String
  date        DateTime    @db.Date
  type        HolidayType
  description String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("holidays")
}

enum HolidayType { holiday eve vacation }
```

### `lessons`

Actual lesson instances, generated from `GroupSeason.schedule`. Both scheduled and cancelled.

```prisma
model Lesson {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  group_season_id String
  group_season    GroupSeason @relation(fields: [group_season_id], references: [id])

  date       DateTime      @db.Date
  start_time String        // HH:MM
  end_time   String        // HH:MM
  location   String?
  category   LessonCategory @default(ice)
  status     LessonStatus   @default(scheduled)
  notes      String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  coaches     LessonCoach[]
  attendances Attendance[]

  @@map("lessons")
}

enum LessonStatus   { scheduled cancelled }
enum LessonCategory { ice fitness other }

model LessonCoach {
  lesson_id String
  coach_id  String
  lesson    Lesson @relation(fields: [lesson_id], references: [id])
  coach     Coach  @relation(fields: [coach_id], references: [id])

  @@id([lesson_id, coach_id])
  @@map("lesson_coaches")
}
```

### `attendances`

```prisma
model Attendance {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  student_id String
  student    Student @relation(fields: [student_id], references: [id])

  lesson_id  String
  lesson     Lesson  @relation(fields: [lesson_id], references: [id])

  // Denormalized for fast queries without joins
  lesson_date DateTime @db.Date

  status      AttendanceStatus
  lesson_type AttendanceLessonType @default(regular)
  notes       String?

  created_at  DateTime @default(now())
  updated_at  DateTime @updatedAt

  // DB enforces deduplication (was frontend-only in Base44)
  @@unique([student_id, lesson_id])

  @@map("attendances")
}

enum AttendanceStatus     { present absent trial }
enum AttendanceLessonType { regular trial }
```

---

## 8. Trial Pipeline

```prisma
model TrialRequest {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  first_name String
  last_name  String
  phone      String
  email      String?

  group_season_id String?
  group_season    GroupSeason? @relation(fields: [group_season_id], references: [id])

  requested_date DateTime? @db.Date
  actual_date    DateTime? @db.Date

  status  TrialStatus @default(pending)

  paid        Boolean @default(false)
  amount_paid Float?

  health_declaration_signed Boolean @default(false)

  // FK to the Student created on conversion (was missing in Base44)
  converted_student_id String?  @unique
  converted_student    Student? @relation("TrialConversion", fields: [converted_student_id], references: [id])

  notes String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  documents Document[]

  @@map("trial_requests")
}

enum TrialStatus {
  form_submitted
  pending
  scheduled
  completed
  cancelled
  not_registered
}
```

*(Add the `converted_student` back-relation to `Student`:)*
```prisma
// In Student model:
converted_from_trial TrialRequest? @relation("TrialConversion")
```

---

## 9. Security & Audit

```prisma
model UserLog {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  user_email         String
  user_name          String
  action_type        AuditAction
  entity_type        String?
  entity_id          String?   // String reference only — not a FK
  entity_name        String?
  action_description String
  old_values         Json?
  new_values         Json?
  ip_address         String?
  user_agent         String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("user_logs")
}

enum AuditAction { create update delete login logout export import }

model FailedLoginAttempt {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  email      String
  ip_address String?
  user_agent String?
  occurred_at DateTime

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("failed_login_attempts")
}

model BlockedAccess {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  block_type     BlockType
  blocked_value  String
  reason         String
  blocked_by     String?
  active         Boolean @default(true)

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("blocked_access")
}

enum BlockType { ip email }

model SystemSetting {
  id          String  @id @default(uuid())
  legacy_id   String? @unique

  key         String  @unique
  value       String
  description String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("system_settings")
}
```

---

## 10. Indexes

```sql
-- Season lookups
CREATE INDEX idx_seasons_active ON seasons(is_active);

-- Group season
CREATE INDEX idx_group_seasons_season ON group_seasons(season_id);
CREATE INDEX idx_group_seasons_group  ON group_seasons(group_id);

-- Enrollment
CREATE INDEX idx_enrollments_student       ON enrollments(student_id);
CREATE INDEX idx_enrollments_group_season  ON enrollments(group_season_id);
CREATE INDEX idx_enrollments_status        ON enrollments(status);

-- Pricing
CREATE INDEX idx_pricing_plans_group_season ON pricing_plans(group_season_id, joining_month);

-- Charges
CREATE INDEX idx_charges_enrollment ON charges(enrollment_id);
CREATE INDEX idx_charges_status     ON charges(status);
CREATE INDEX idx_charges_period     ON charges(period_year, period_month);

-- Payments
CREATE INDEX idx_payments_student ON payments(student_id);
CREATE INDEX idx_payments_date    ON payments(payment_date);

-- Payment allocations
CREATE INDEX idx_allocations_payment ON payment_allocations(payment_id);
CREATE INDEX idx_allocations_charge  ON payment_allocations(charge_id);

-- Students
CREATE INDEX idx_students_status ON students(status);
CREATE INDEX idx_students_phone  ON students(phone);

-- Guardians
CREATE INDEX idx_student_guardians_guardian ON student_guardians(guardian_id);

-- Documents
CREATE INDEX idx_documents_student ON documents(student_id);
CREATE INDEX idx_documents_type    ON documents(type);

-- Health declarations
CREATE INDEX idx_health_declarations_student      ON health_declarations(student_id);
CREATE INDEX idx_health_declarations_match_status ON health_declarations(match_status);

-- Lessons
CREATE INDEX idx_lessons_group_season_date ON lessons(group_season_id, date);

-- Attendance
CREATE INDEX idx_attendances_student     ON attendances(student_id);
CREATE INDEX idx_attendances_lesson_date ON attendances(lesson_date);

-- Trial
CREATE INDEX idx_trial_requests_status ON trial_requests(status);

-- Audit
CREATE INDEX idx_user_logs_entity    ON user_logs(entity_type, entity_id);
CREATE INDEX idx_user_logs_user      ON user_logs(user_email);
CREATE INDEX idx_user_logs_created   ON user_logs(created_at);
```

---

## 11. What Is Not in This Schema

| Excluded | Reason |
|---|---|
| `MonthlyPricing` | 0 records in Base44, superseded by `PricingPlan` |
| `payment_status` on Student | Replaced by derived balance from `Charge` + `PaymentAllocation` |
| `debt_amount` on Student | Derived, never stored |
| `full_name` on Student | Computed in application layer |
| URL fields on Student (`health_declaration_url`, `registration_form_url`, etc.) | Replaced by `documents` table |
| Inline `parent_name` / `parent_phone` on Student | Replaced by `guardians` table |
| `default_instructors[]` on Group | Moved to `GroupSeasonCoach` junction table |
| Disabled backend function stubs | Not represented — dead code is deleted, not modelled |
