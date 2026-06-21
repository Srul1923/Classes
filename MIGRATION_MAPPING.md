# Ice Peaks Club V2 — Migration Mapping

This document is the authoritative reference for mapping every V1 Base44 entity field
to the corresponding V2 PostgreSQL column. It also specifies transformation rules,
resolution steps, and what is dropped/added.

---

## Entity Import Order

Must be followed to satisfy FK dependencies.

| Order | Entity | V2 Table | V1 Record Count | Notes |
|---|---|---|---|---|
| 1 | Group | `groups` | 8 | No deps |
| 2 | Coach | `coaches` | 6 | No deps; must import before Lesson |
| 3 | Holiday | `holidays` | 94 | No deps |
| 4 | AnnualEnrollmentPricing | `annual_enrollment_pricing` | 70 | FK: group_id |
| 5 | HealthDeclarationForm | `health_declaration_forms` | 49 | Import before Student for FK remap |
| 6 | Student | `students` | 310 | FK: group_id, health_declaration_form_id |
| 7 | TrialLesson | `trial_lessons` | 396 | FK: group_id, optional converted_student_id |
| 8 | Lesson | `lessons` | 531 | FK: group_id; coach names resolved |
| 9 | Payment | `payments` | 930 | FK: student_id |
| 10 | GreenInvoicePayment | `green_invoice_payments` | 141 | FK: student_id |
| 11 | PaymentLink | `payment_links` | 8 | Nested FKs in JSON |
| 12 | UnmatchedPayment | `unmatched_payments` | 119 | Soft FK: potential_matches[] |
| 13 | Attendance | `attendances` | >5,000 | FK: student_id; paginate; dedup |
| — | MonthlyPricing | DROPPED | 0 | Not migrated |
| Archive | SystemSettings | `system_settings` | 2 | Recreate manually or import |
| Archive | UserLog | `user_logs` | >5,000 | Archive only; entity_id not remapped |
| Archive | FailedLoginAttempt | `failed_login_attempts` | 56 | Archive only |
| Archive | BlockedAccess | `blocked_access` | 1 | Recreate manually |

---

## Field Mapping Tables

### Group → `groups`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| *(auto)* | `id` | New UUID |
| `name` | `name` | Direct |
| `subtitle` | `subtitle` | Direct |
| `group_cost` | `group_cost` | Direct |
| `monthly_payment_link` | `monthly_payment_link` | Direct |
| `whatsapp_group_link` | `whatsapp_group_link` | Direct |
| `default_instructors[]` (name strings) | Inside `schedule` JSON as `coach_ids[]` | Resolve each name → coach UUID via Coach name map |
| `schedule[]` | `schedule` (JSON) | Transform: replace `instructors[]` name strings with `coach_ids[]` UUIDs |
| `enrollment_options[]` | `enrollment_options` (JSON) | Direct |
| `active` | `active` | Direct |
| `created_date` | `created_at` | Parse ISO string |
| `updated_date` | `updated_at` | Parse ISO string |

---

### Coach → `coaches`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `name` | `name` | Direct |
| `active` | `active` | Direct |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

**After import:** Build `coachNameMap: { [name: string]: uuid }` for use by Group/Lesson import.

---

### Holiday → `holidays`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `name` | `name` | Direct |
| `date` | `date` | Direct (yyyy-MM-dd) |
| `type` | `type` | Direct (enum: holiday/vacation/eve) |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

---

### AnnualEnrollmentPricing → `annual_enrollment_pricing`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `group_id` | `group_id` | Remap via idMap.groups |
| `enrollment_option_name` | `enrollment_option_name` | Direct (null if empty string) |
| `joining_month` | `joining_month` | Direct |
| `joining_year` | `joining_year` | Direct |
| `monthly_full_cost` | `monthly_full_cost` | Direct |
| `monthly_direct_debit_cost` | `monthly_direct_debit_cost` | Direct |
| `annual_full_payment_cost` | `annual_full_payment_cost` | Direct |
| `notes` | `notes` | Direct |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

---

### HealthDeclarationForm → `health_declaration_forms`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `student_name` | `student_name` | Direct |
| `birth_date` | `birth_date` | Direct |
| `parent_name` | `parent_name` | Direct |
| `phone` | `phone` | Direct |
| `address` | `address` | Direct |
| `medical_history` | `medical_history` | Direct (JSON) |
| `current_medications[]` | `current_medications` | Direct (JSON) |
| `emergency_contact` | `emergency_contact` | Direct (JSON) |
| `signature_url` | `signature_url` | Import as-is (Base44 URL); file migration updates this later |
| `parent_signature_url` | `parent_signature_url` | Same |
| `form_data` | `form_data` | Direct (JSON) |
| `matched_student_id` | `matched_student_id` | Remap via idMap.students (if present) |
| `match_status` | `match_status` | Direct |
| `match_confidence` | `match_confidence` | Direct |
| `potential_matches[]` | `potential_matches` | Remap each ID via idMap.students |
| `notes` | `notes` | Direct |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

---

### Student → `students`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `first_name` | `first_name` | Direct |
| `last_name` | `last_name` | Direct |
| `full_name` | *(drop)* | V2 uses generated column |
| `phone` | `phone` | Direct |
| `email` | `email` | Direct |
| `parent_name` | `parent_name` | Direct |
| `parent_phone` | `parent_phone` | Direct |
| `gender` | `gender` | Direct |
| `birth_date` | `birth_date` | Direct |
| `group_id` | `group_id` | Remap via idMap.groups |
| `chosen_enrollment_option` | `chosen_enrollment_option` | Direct |
| `enrollment_change_date` | `enrollment_change_date` | Direct |
| `payment_track` | `payment_track` | Direct |
| `payment_status` | `payment_status` | Direct; `refunded` is now valid in V2 |
| `debt_amount` | `debt_amount` | Direct |
| `discount_amount` | `discount_amount` | Direct |
| `discount_reason` | `discount_reason` | Direct |
| `existing_forms[]` | `existing_forms` | Direct (string array) |
| `registration_form_status` | `registration_form_status` | Direct |
| `health_declaration_status` | `health_declaration_status` | Direct |
| `health_declaration_url` | `health_declaration_url` | Import as-is; file migration updates |
| `registration_form_url` | `registration_form_url` | Import as-is; file migration updates |
| `id_copy_url` | `id_copy_url` | Import as-is; file migration updates |
| `medical_certificate_url` | `medical_certificate_url` | Import as-is; file migration updates |
| `green_invoice_customer_id` | `green_invoice_customer_id` | Direct |
| `online_registration_data` | `online_registration_data` | Import as-is (JSON); `signature_url` inside is updated by file migration |
| `health_declaration_form_id` | `health_declaration_form_id` | Remap via idMap.healthDeclarationForms |
| `status` | `status` | Direct |
| `notes` | `notes` | Direct |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

---

### TrialLesson → `trial_lessons`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `first_name` | `first_name` | Direct |
| `last_name` | `last_name` | Direct |
| `student_name` | *(drop)* | V2 generates from first+last |
| `phone` | `phone` | Direct |
| `email` | `email` | Direct |
| `group_id` | `group_id` | Remap via idMap.groups |
| `requested_date` | `requested_date` | Direct |
| `actual_date` | `actual_date` | Direct |
| `status` | `status` | Direct |
| `converted_to_student` | `converted_to_student` | Direct |
| *(missing in V1)* | `converted_student_id` | Cannot resolve — left null; requires manual linking post-import |
| `paid` | `paid` | Direct |
| `amount_paid` | `amount_paid` | Direct |
| `signature_url` | `signature_url` | Import as-is; file migration updates |
| `health_declaration_signed` | `health_declaration_signed` | Direct |
| `notes` | `notes` | Direct |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

---

### Lesson → `lessons` + `lesson_coaches`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `group_id` | `group_id` | Remap via idMap.groups |
| `date` | `date` | Direct |
| `start_time` | `start_time` | Direct |
| `end_time` | `end_time` | Direct |
| `status` | `status` | Direct |
| `lesson_category` | `lesson_category` | Direct |
| `location` | `location` | Direct |
| `notes` | `notes` | Direct |
| `instructors[]` (name strings) | `lesson_coaches` junction | Resolve each name → coach_id via coachNameMap; insert rows into `lesson_coaches`; log unresolved names |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

---

### Attendance → `attendances`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `student_id` | `student_id` | Remap via idMap.students |
| `lesson_date` | `lesson_date` | Direct |
| *(missing in V1)* | `lesson_id` | Resolve by matching `(group_id_from_student.group_id, lesson_date)` — optional best-effort |
| `status` | `status` | Direct |
| `lesson_type` | `lesson_type` | Direct |
| `notes` | `notes` | Direct |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

**Deduplication:** Before inserting, group by `(student_id_new, lesson_date)`. Keep the record with the latest `created_date`. Log count of dropped duplicates.

---

### Payment → `payments`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `student_id` | `student_id` | Remap via idMap.students |
| `amount` | `amount` | Direct |
| `payment_date` | `payment_date` | Direct |
| `payment_method` | `payment_method` | Direct |
| `type` | `type` | Direct |
| `document_number` | `document_number` | Direct |
| `description` | `description` | Direct |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

---

### GreenInvoicePayment → `green_invoice_payments`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `student_id` | `student_id` | Remap via idMap.students |
| `green_invoice_document_id` | `green_invoice_document_id` | Direct |
| `green_invoice_customer_id` | `green_invoice_customer_id` | Direct |
| `document_type` | `document_type` | Direct |
| `document_number` | `document_number` | Direct |
| `amount` | `amount` | Direct |
| `currency` | `currency` | Direct |
| `issue_date` | `issue_date` | Direct |
| `due_date` | `due_date` | Direct |
| `status` | `status` | Direct |
| `document_url` | `document_url` | Direct (GI-hosted, stays valid) |
| `description` | `description` | Direct |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

---

### PaymentLink → `payment_links`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `link_name` | `link_name` | Direct |
| `link_url` | `link_url` | Direct (GI-hosted) |
| `green_invoice_link_id` | `green_invoice_link_id` | Direct |
| `amount` | `amount` | Direct |
| `status` | `status` | Direct |
| `payments_received[]` | `payments_received` | Remap nested IDs (second pass): `assigned_to_student_id` via idMap.students, `assigned_to_trial_lesson_id` via idMap.trialLessons |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

---

### UnmatchedPayment → `unmatched_payments`

| V1 Field | V2 Column | Transform |
|---|---|---|
| `id` | `legacy_id` | Store as-is |
| `raw_payload` | `raw_payload` | Direct (JSON) |
| `reason` | `reason` | Direct |
| `status` | `status` | Direct |
| `potential_matches[]` | `potential_matches` | Remap each via idMap.students; warn if not found |
| `created_date` | `created_at` | Parse |
| `updated_date` | `updated_at` | Parse |

---

## File URL Inventory (901 files)

These fields hold Base44 storage URLs that must be replaced by file migration script:

| Entity | Field | Count | Sensitivity |
|---|---|---|---|
| Student | `registration_form_url` | 228 | High — PII |
| Student | `online_registration_data.signature_url` | 219 | High — signature |
| Student | `health_declaration_url` | 11 | Very High — medical |
| Student | `id_copy_url` | 6 | Very High — national ID |
| Student | `medical_certificate_url` | 4 | Very High — medical |
| TrialLesson | `signature_url` | 384 | High |
| HealthDeclarationForm | `signature_url` | ~40 | Very High |
| HealthDeclarationForm | `parent_signature_url` | ~9 | Very High |
| **TOTAL** | | **901** | |

**Note:** Some `signature_url` values may be `data:image/png;base64,...` (self-contained). The file migration script should detect this pattern and skip downloading — the value is already fully portable.

---

## Post-Import Manual Steps

| Step | Reason |
|---|---|
| Link `TrialLesson.converted_student_id` | V1 had no FK; requires manual matching by name/phone/date |
| Recreate `SystemSettings` entries | Sensitive config — import separately or enter manually |
| Re-enter `BlockedAccess` | Only 1 record — recreate manually |
| Point Green Invoice webhook to V2 URL | Webhook URL changes when moving off Base44 |
| Reconfigure auth (Clerk) | Google OAuth app needs new callback URLs |
| Verify `admin_security_emails` | Re-enter in new SystemSettings |
| Run file migration script | Downloads 901 files from Base44, uploads to R2, updates DB |
| Verify coach name resolution | Review import report warnings for unresolved coach names |
