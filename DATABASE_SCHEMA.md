# Ice Peaks Club V2 — Database Schema (Prisma / PostgreSQL)

All tables include:
- `id` — UUID primary key (new system ID)
- `legacy_id` — nullable string (original Base44 ID, preserved for traceability)
- `created_at`, `updated_at` — timestamps

---

## Table: `groups`

```prisma
model Group {
  id          String   @id @default(uuid())
  legacy_id   String?  @unique

  name        String
  subtitle    String?
  group_cost  Float?          // Fallback cost if no AnnualEnrollmentPricing
  monthly_payment_link  String?
  whatsapp_group_link   String?
  active      Boolean  @default(true)

  // schedule and enrollment_options stored as structured JSON
  schedule            Json     @default("[]")
  // [{ day_of_week, start_time, end_time, coach_ids: uuid[], lesson_category, location }]
  // NOTE: coach_ids replaces V1 name strings

  enrollment_options  Json     @default("[]")
  // [{ option_name, cost, days_included }]

  created_at  DateTime @default(now())
  updated_at  DateTime @updatedAt

  // Relations
  students              Student[]
  lessons               Lesson[]
  trial_lessons         TrialLesson[]
  annual_pricing        AnnualEnrollmentPricing[]

  @@map("groups")
}
```

---

## Table: `coaches`

```prisma
model Coach {
  id         String   @id @default(uuid())
  legacy_id  String?  @unique

  name       String
  active     Boolean  @default(true)

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  // Relations (via junction tables)
  lesson_coaches  LessonCoach[]

  @@map("coaches")
}
```

**V2 change:** Coaches now have UUIDs. All references use `coach_id` FK instead of name strings.
Name-based references in V1 JSON (Group.schedule, Lesson.instructors) are resolved during import.

---

## Table: `lessons`

```prisma
model Lesson {
  id          String   @id @default(uuid())
  legacy_id   String?  @unique

  group_id    String
  group       Group    @relation(fields: [group_id], references: [id])

  date             String   // yyyy-MM-dd
  start_time       String   // HH:MM
  end_time         String   // HH:MM
  status           LessonStatus  @default(scheduled)
  lesson_category  LessonCategory @default(ice)
  location         String?
  notes            String?

  created_at  DateTime @default(now())
  updated_at  DateTime @updatedAt

  coaches     LessonCoach[]
  attendances Attendance[]

  @@map("lessons")
}

model LessonCoach {
  lesson_id  String
  coach_id   String
  lesson     Lesson @relation(fields: [lesson_id], references: [id])
  coach      Coach  @relation(fields: [coach_id], references: [id])

  @@id([lesson_id, coach_id])
  @@map("lesson_coaches")
}

enum LessonStatus   { scheduled cancelled }
enum LessonCategory { ice fitness other }
```

---

## Table: `holidays`

```prisma
model Holiday {
  id         String      @id @default(uuid())
  legacy_id  String?     @unique

  name       String
  date       String      // yyyy-MM-dd
  type       HolidayType

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("holidays")
}

enum HolidayType { holiday vacation eve }
```

---

## Table: `annual_enrollment_pricing`

```prisma
model AnnualEnrollmentPricing {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  group_id              String
  group                 Group  @relation(fields: [group_id], references: [id])
  enrollment_option_name String?  // null = applies to all options
  joining_month         Int      // 1–12
  joining_year          Int?

  monthly_full_cost          Float
  monthly_direct_debit_cost  Float
  annual_full_payment_cost   Float
  notes                      String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("annual_enrollment_pricing")
}
```

---

## Table: `health_declaration_forms`

```prisma
model HealthDeclarationForm {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  student_name      String
  birth_date        String?
  parent_name       String?
  phone             String
  address           String?

  medical_history      Json?   // { head_injury, loss_of_consciousness, ... }
  current_medications  Json    @default("[]")
  emergency_contact    Json?   // { name, phone, relationship }

  signature_url        String?  // R2 URL after migration
  parent_signature_url String?  // R2 URL after migration
  form_data            Json?    // Full raw submission

  matched_student_id   String?
  matched_student      Student? @relation("HealthFormMatch", fields: [matched_student_id], references: [id])
  match_status         MatchStatus @default(pending)
  match_confidence     Float?
  potential_matches    String[] // Array of Student IDs

  notes      String?
  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  student    Student? @relation("StudentHealthForm")

  @@map("health_declaration_forms")
}

enum MatchStatus { auto_matched manual_matched no_match pending }
```

---

## Table: `students`

```prisma
model Student {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  first_name  String
  last_name   String
  // full_name is a generated column in PostgreSQL:
  // GENERATED ALWAYS AS (first_name || ' ' || last_name) STORED
  // Prisma doesn't support generated columns natively; use DB-level migration

  phone        String
  email        String?
  parent_name  String?
  parent_phone String?
  gender       Gender?
  birth_date   String?  // yyyy-MM-dd

  group_id    String?
  group       Group?  @relation(fields: [group_id], references: [id])

  chosen_enrollment_option  String?
  enrollment_change_date    String?  // yyyy-MM-dd (pricing anchor date)

  payment_track   PaymentTrack    @default(monthly_full_price)
  payment_status  PaymentStatus   @default(paid)
  debt_amount     Float?
  discount_amount Float?
  discount_reason String?

  existing_forms               String[]  // Manual checklist
  registration_form_status     FormStatus    @default(not_submitted)
  health_declaration_status    SignedStatus  @default(not_signed)

  // File URLs — all R2 after migration
  health_declaration_url   String?
  registration_form_url    String?
  id_copy_url              String?
  medical_certificate_url  String?

  // External
  green_invoice_customer_id  String?
  online_registration_data   Json?   // Preserved from V1; signature_url nested inside is also migrated

  health_declaration_form_id  String?  @unique
  health_declaration_form     HealthDeclarationForm? @relation("StudentHealthForm", fields: [health_declaration_form_id], references: [id])

  status  StudentStatus @default(active)
  notes   String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  // Relations
  attendances          Attendance[]
  payments             Payment[]
  green_invoice_payments GreenInvoicePayment[]
  health_form_matches  HealthDeclarationForm[] @relation("HealthFormMatch")
  converted_from_trial TrialLesson?  @relation("TrialConversion")

  @@map("students")
}

enum Gender        { male female }
enum PaymentTrack  { monthly_full_price monthly_direct_debit annual_full_payment }
enum PaymentStatus { paid debt refunded }  // refunded restored
enum FormStatus    { submitted not_submitted }
enum SignedStatus  { signed not_signed }
enum StudentStatus { active archived }
```

---

## Table: `attendances`

```prisma
model Attendance {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  student_id   String
  student      Student @relation(fields: [student_id], references: [id])

  lesson_id    String?  // Optional FK to Lesson (V1 only stored lesson_date)
  lesson       Lesson?  @relation(fields: [lesson_id], references: [id])
  lesson_date  String   // yyyy-MM-dd (denormalized for query speed)

  status       AttendanceStatus
  lesson_type  LessonType  @default(regular)
  notes        String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  // V2 enforces deduplication at DB level (V1 did it only in UI)
  @@unique([student_id, lesson_date])
  @@map("attendances")
}

enum AttendanceStatus { present absent trial }
enum LessonType       { regular trial }
```

---

## Table: `payments`

```prisma
model Payment {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  student_id     String
  student        Student @relation(fields: [student_id], references: [id])

  amount         Float    // Positive = payment, negative = refund
  payment_date   String   // yyyy-MM-dd
  payment_method PaymentMethod @default(manual)
  type           PaymentType   @default(payment)
  document_number String?
  description    String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("payments")
}

enum PaymentMethod { manual green_invoice_webhook }
enum PaymentType   { payment refund }
```

---

## Table: `green_invoice_payments`

```prisma
model GreenInvoicePayment {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  student_id    String
  student       Student @relation(fields: [student_id], references: [id])

  green_invoice_document_id  String
  green_invoice_customer_id  String?
  document_type  GIDocumentType
  document_number String?
  amount         Float
  currency       String  @default("ILS")
  issue_date     String  // yyyy-MM-dd
  due_date       String?
  status         String?
  document_url   String?  // Green Invoice hosted — stays valid
  description    String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("green_invoice_payments")
}

enum GIDocumentType { invoice receipt quote credit_invoice }
```

---

## Table: `trial_lessons`

```prisma
model TrialLesson {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  first_name  String
  last_name   String
  phone       String
  email       String?

  group_id    String?
  group       Group?  @relation(fields: [group_id], references: [id])

  requested_date  String?  // yyyy-MM-dd
  actual_date     String?  // yyyy-MM-dd
  status          TrialStatus @default(pending)

  converted_to_student   Boolean  @default(false)
  converted_student_id   String?  @unique  // V2: actual FK (was missing in V1)
  converted_student      Student? @relation("TrialConversion", fields: [converted_student_id], references: [id])

  paid             Boolean  @default(false)
  amount_paid      Float?
  signature_url    String?  // R2 URL after migration
  health_declaration_signed Boolean @default(false)
  notes            String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("trial_lessons")
}

enum TrialStatus { form_submitted pending scheduled completed cancelled not_registered }
```

---

## Table: `payment_links`

```prisma
model PaymentLink {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  link_name              String
  link_url               String?
  green_invoice_link_id  String?
  amount                 Float?
  status                 LinkStatus @default(active)

  payments_received  Json  @default("[]")
  // Each item: { payer_name, payer_phone, payer_email, payment_date,
  //   invoice_number, amount_paid, green_invoice_document_id,
  //   payment_method, payment_status,
  //   assigned_to_student_id (new UUID),
  //   assigned_to_trial_lesson_id (new UUID) }
  // IDs are remapped during import.

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("payment_links")
}

enum LinkStatus { active inactive }
```

---

## Table: `unmatched_payments`

```prisma
model UnmatchedPayment {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  raw_payload       Json
  reason            UnmatchedReason
  status            UnmatchedStatus @default(pending)
  potential_matches String[]  // New Student UUIDs (remapped during import)

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("unmatched_payments")
}

enum UnmatchedReason {
  no_match multiple_matches error
  multiple_phone_matches multiple_name_matches
  multiple_partial_matches no_identifying_info no_transactions
}
enum UnmatchedStatus { pending resolved }
```

---

## Table: `system_settings`

```prisma
model SystemSettings {
  id          String  @id @default(uuid())
  legacy_id   String? @unique

  setting_key    String  @unique
  setting_value  String
  description    String?

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@map("system_settings")
}
```

**Known keys:** `admin_security_emails` (comma-separated)

---

## Tables: Security & Audit

```prisma
model UserLog {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  user_email         String
  user_name          String
  action_type        UserAction
  entity_type        String?
  entity_id          String?   // String reference — not a FK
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

enum UserAction { create update delete login logout export import }

model FailedLoginAttempt {
  id         String  @id @default(uuid())
  legacy_id  String? @unique

  email      String
  ip_address String?
  user_agent String?
  timestamp  DateTime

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
```

---

## Dropped from V1

| Entity | Reason |
|---|---|
| `MonthlyPricing` | 0 records, superseded by `AnnualEnrollmentPricing`. Not migrated. |

---

## Key Indexes (beyond PKs)

```sql
-- Student lookups
CREATE INDEX idx_students_group ON students(group_id);
CREATE INDEX idx_students_phone ON students(phone);
CREATE INDEX idx_students_status ON students(status);

-- Attendance
CREATE INDEX idx_attendance_student ON attendances(student_id);
CREATE INDEX idx_attendance_date ON attendances(lesson_date);

-- Payments
CREATE INDEX idx_payments_student ON payments(student_id);
CREATE INDEX idx_gi_payments_student ON green_invoice_payments(student_id);

-- Lessons
CREATE INDEX idx_lessons_group_date ON lessons(group_id, date);

-- Trial pipeline
CREATE INDEX idx_trial_status ON trial_lessons(status);

-- Audit
CREATE INDEX idx_user_log_entity ON user_logs(entity_type, entity_id);
```
