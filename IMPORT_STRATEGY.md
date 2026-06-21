# Ice Peaks Club V2 — Import Strategy

## Design Principles

1. **Dry-run first** — every import can run in validation-only mode with no DB writes
2. **Idempotent** — running the same import twice is safe (upsert by `legacy_id`)
3. **Report-driven** — every run produces a structured JSON report
4. **Non-destructive** — import never deletes existing rows; it creates or updates
5. **Legacy IDs preserved** — every imported row stores the original Base44 ID in `legacy_id`

---

## Import API Endpoints

All import endpoints live under `/api/import/` and require `admin` role.

```
POST /api/import/run          — Full import or single entity import
POST /api/import/dry-run      — Validate only, no writes
GET  /api/import/status/:jobId — Stream progress
GET  /api/import/report/:jobId — Fetch completed report
POST /api/import/rollback/:jobId — Delete all rows created by a job
```

### Request body

```json
{
  "entities": ["groups", "coaches", "students"],  // or "all"
  "dryRun": true,
  "source": "base44_export",
  "data": {
    "groups": [...],
    "coaches": [...],
    "students": [...]
  }
}
```

---

## Import Job Lifecycle

```
PENDING → VALIDATING → (dry-run ends here) → IMPORTING → COMPLETE
                    ↘ VALIDATION_FAILED
                                          ↘ IMPORT_FAILED
```

Every job gets a UUID `jobId`. Progress and report are stored in a `import_jobs` table.

---

## Validation Rules (run in dry-run and before import)

### Universal (every entity)
- `legacy_id` must be present and non-empty
- No duplicate `legacy_id` within the batch

### Entity-specific

**Groups**
- `name` required

**Coaches**
- `name` required

**AnnualEnrollmentPricing**
- `group_id` (legacy) must exist in imported groups or current DB
- `joining_month` must be 1–12

**HealthDeclarationForm**
- `phone` required
- `signature_url` required
- If `matched_student_id` present: student must exist or be in current batch

**Students**
- `first_name`, `last_name`, `phone` required
- If `group_id` present: group must exist or be in current batch
- If `health_declaration_form_id` present: form must exist or be in current batch
- `payment_track` must be one of: `monthly_full_price`, `monthly_direct_debit`, `annual_full_payment`
- `payment_status` must be one of: `paid`, `debt`, `refunded`
- `status` must be one of: `active`, `archived`

**Lessons**
- `group_id` required and must resolve
- `date`, `start_time`, `end_time` required
- `instructors[]` (V1 name strings) — each name must match a Coach record; warn if not found (don't fail)

**Attendances**
- `student_id` required and must resolve
- `lesson_date` required
- `status` must be one of: `present`, `absent`, `trial`
- Duplicate `(student_id, lesson_date)` pairs in batch → keep latest by `created_date`; report count

**Payments**
- `student_id` required and must resolve
- `amount` and `payment_date` required

**GreenInvoicePayments**
- `student_id` required and must resolve
- `green_invoice_document_id` required
- `amount` and `issue_date` required

**TrialLessons**
- `first_name`, `last_name`, `phone` required
- If `group_id` present: must resolve
- `status` must be a valid `TrialStatus` value

**PaymentLinks**
- `payments_received[].assigned_to_student_id` — must resolve if present; warn if not
- `payments_received[].assigned_to_trial_lesson_id` — must resolve if present; warn if not

**UnmatchedPayments**
- `raw_payload` required
- `reason` must be valid enum value
- `potential_matches[]` — each ID must resolve if present; warn if not

**UserLogs** (archive import only)
- `user_email`, `user_name`, `action_type`, `action_description` required
- `entity_id` is a string — **not resolved** (IDs are stale post-migration)

---

## ID Remapping

During import, a `legacy_id_map` is built per entity type:

```typescript
type IdMap = {
  [entityType: string]: {
    [legacyId: string]: string  // new UUID
  }
}
```

The map is built in dependency order (see MIGRATION_MAPPING.md).
All FK references are resolved through this map before writing.

Nested FKs (e.g., `PaymentLink.payments_received[].assigned_to_student_id`) are resolved with a second pass after all top-level entities are imported.

---

## Coach Name Resolution

V1 stored coaches as name strings. The import process:

1. Load all `Coach` records (imported earlier in the run)
2. Build a `nameToIdMap: { [name: string]: uuid }`
3. For each `Lesson.instructors[]` name string:
   - If exact match → use `coach_id`
   - If no match → log warning, skip (do not fail)
4. For each `Group.schedule[].instructors[]` and `Group.default_instructors[]`:
   - Same resolution; store as `coach_ids[]` in the `schedule` JSON

---

## File URL Migration (separate step)

File URLs are **not** migrated during entity import. They are handled by a separate `scripts/migrate-files/` script that:

1. Reads all imported Students, TrialLessons, HealthDeclarationForms from DB
2. Finds all Base44 storage URLs (fields listed in `FILE_URL_INVENTORY` in MIGRATION_MAPPING.md)
3. Downloads each file (authenticated)
4. Uploads to Cloudflare R2
5. Updates the DB record with the new R2 URL

During entity import, all Base44 URL fields are imported as-is. A `file_migration_status` flag is NOT stored per-record — the file migration script uses the presence of a Base44 URL pattern to detect un-migrated files.

---

## Validation Report Format

```json
{
  "jobId": "uuid",
  "mode": "dry-run",
  "timestamp": "2026-06-21T10:00:00Z",
  "summary": {
    "total_records": 2400,
    "valid": 2381,
    "warnings": 15,
    "errors": 4
  },
  "entities": {
    "students": {
      "total": 310,
      "valid": 310,
      "warnings": 2,
      "errors": 0,
      "warning_details": [
        { "legacy_id": "abc123", "field": "group_id", "message": "Group not found — student will have no group" }
      ]
    },
    "attendances": {
      "total": 5240,
      "valid": 5218,
      "warnings": 22,
      "errors": 0,
      "deduplication": {
        "duplicates_found": 22,
        "kept": 22,
        "dropped": 22
      }
    },
    "lessons": {
      "total": 531,
      "valid": 531,
      "warnings": 3,
      "errors": 0,
      "warning_details": [
        { "legacy_id": "lesson_x", "field": "instructors[0]", "message": "Coach name 'מאמן לא ידוע' not found — skipped" }
      ]
    }
  },
  "errors": [
    { "entity": "payments", "legacy_id": "pay_999", "field": "student_id", "message": "Student legacy_id 'stu_deleted' not found" }
  ]
}
```

---

## Rollback

Each import job records every inserted row's UUID in an `import_job_rows` join table.
`POST /api/import/rollback/:jobId` deletes all rows that job created, in reverse dependency order.

Rollback is only available while no subsequent jobs have touched those rows.

---

## Large Tables (>5,000 records)

`Attendance` and `UserLog` exceed Base44's SDK export cap. Import them in paginated chunks:

```
POST /api/import/run
{
  "entities": ["attendances"],
  "chunk": { "offset": 0, "limit": 1000 },
  "jobId": "existing-job-uuid"   // append to existing job
}
```

The same `jobId` can be reused for chunked imports of the same entity; the report accumulates.
