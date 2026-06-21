// TypeScript types for the raw Base44 export format.
// These types represent the SOURCE data — not the V2 schema.
// Used only by the import pipeline to validate and transform incoming data.

export interface LegacyGroup {
  id: string
  name: string
  subtitle?: string
  group_cost?: number
  monthly_payment_link?: string
  whatsapp_group_link?: string
  default_instructors: string[]
  schedule: LegacyScheduleSlot[]
  enrollment_options: LegacyEnrollmentOption[]
  active: boolean
  created_date: string
  updated_date: string
}

export interface LegacyScheduleSlot {
  day_of_week: string
  start_time: string
  end_time: string
  instructors: string[]
  lesson_category: 'ice' | 'fitness' | 'other'
  location?: string
}

export interface LegacyEnrollmentOption {
  option_name: string
  cost?: number
  days_included: string[]
}

export interface LegacyCoach {
  id: string
  name: string
  active: boolean
  created_date: string
  updated_date: string
}

export interface LegacyHoliday {
  id: string
  name: string
  date: string
  type: 'holiday' | 'vacation' | 'eve'
  created_date: string
  updated_date: string
}

export interface LegacyAnnualEnrollmentPricing {
  id: string
  group_id: string
  enrollment_option_name?: string
  joining_month: number
  joining_year?: number
  monthly_full_cost: number
  monthly_direct_debit_cost: number
  annual_full_payment_cost: number
  notes?: string
  created_date: string
  updated_date: string
}

export interface LegacyStudent {
  id: string
  first_name: string
  last_name: string
  full_name?: string
  phone: string
  email?: string
  parent_name?: string
  parent_phone?: string
  gender?: 'male' | 'female'
  birth_date?: string
  group_id?: string
  chosen_enrollment_option?: string
  enrollment_change_date?: string
  payment_track?: 'monthly_full_price' | 'monthly_direct_debit' | 'annual_full_payment'
  payment_status?: 'paid' | 'debt' | 'refunded'
  debt_amount?: number | null
  discount_amount?: number | null
  discount_reason?: string
  existing_forms?: string[]
  registration_form_status?: 'submitted' | 'not_submitted'
  health_declaration_status?: 'signed' | 'not_signed'
  health_declaration_url?: string
  registration_form_url?: string
  id_copy_url?: string
  medical_certificate_url?: string
  green_invoice_customer_id?: string
  online_registration_data?: Record<string, unknown>
  health_declaration_form_id?: string
  status?: 'active' | 'archived'
  notes?: string
  created_date: string
  updated_date: string
}

export interface LegacyHealthDeclarationForm {
  id: string
  student_name: string
  birth_date?: string
  parent_name?: string
  phone: string
  address?: string
  medical_history?: Record<string, unknown>
  current_medications?: Array<{ medication_name: string; dosage: string; reason: string }>
  emergency_contact?: { name: string; phone: string; relationship: string }
  signature_url?: string
  parent_signature_url?: string
  form_data?: Record<string, unknown>
  matched_student_id?: string
  match_status?: 'auto_matched' | 'manual_matched' | 'no_match' | 'pending'
  match_confidence?: number
  potential_matches?: string[]
  notes?: string
  created_date: string
  updated_date: string
}

export interface LegacyTrialLesson {
  id: string
  first_name: string
  last_name: string
  student_name?: string
  phone: string
  email?: string
  requested_date?: string
  group_id?: string
  status?: 'form_submitted' | 'pending' | 'scheduled' | 'completed' | 'cancelled' | 'not_registered'
  actual_date?: string
  converted_to_student?: boolean
  notes?: string
  paid?: boolean
  amount_paid?: number | null
  signature_url?: string
  health_declaration_signed?: boolean
  created_date: string
  updated_date: string
}

export interface LegacyLesson {
  id: string
  group_id: string
  date: string
  start_time: string
  end_time: string
  status: 'scheduled' | 'cancelled'
  notes?: string
  instructors: string[]
  lesson_category: 'ice' | 'fitness' | 'other'
  location?: string
  created_date: string
  updated_date: string
}

export interface LegacyAttendance {
  id: string
  student_id: string
  lesson_date: string
  status: 'present' | 'absent' | 'trial'
  lesson_type?: 'regular' | 'trial'
  notes?: string
  created_date: string
  updated_date: string
}

export interface LegacyPayment {
  id: string
  student_id: string
  amount: number
  payment_date: string
  payment_method?: 'manual' | 'green_invoice_webhook'
  type?: 'payment' | 'refund'
  document_number?: string
  description?: string
  created_date: string
  updated_date: string
}

export interface LegacyGreenInvoicePayment {
  id: string
  student_id: string
  green_invoice_document_id: string
  green_invoice_customer_id?: string
  document_type?: 'invoice' | 'receipt' | 'quote' | 'credit_invoice'
  document_number?: string
  amount: number
  currency?: string
  issue_date: string
  due_date?: string
  status?: string
  document_url?: string
  description?: string
  created_date: string
  updated_date: string
}

export interface LegacyPaymentLink {
  id: string
  link_name: string
  link_url?: string
  green_invoice_link_id?: string
  amount?: number
  status?: 'active' | 'inactive'
  payments_received?: LegacyPaymentLinkReceipt[]
  created_date: string
  updated_date: string
}

export interface LegacyPaymentLinkReceipt {
  payer_name?: string
  payer_phone?: string
  payer_email?: string
  payment_date?: string
  invoice_number?: string
  amount_paid?: number
  green_invoice_document_id?: string
  payment_method?: string
  payment_status?: string
  assigned_to_student_id?: string
  assigned_to_trial_lesson_id?: string
}

export interface LegacyUnmatchedPayment {
  id: string
  raw_payload: Record<string, unknown>
  reason: string
  status: 'pending' | 'resolved'
  potential_matches?: string[]
  created_date: string
  updated_date: string
}

export interface LegacyUserLog {
  id: string
  user_email: string
  user_name: string
  action_type: string
  entity_type?: string
  entity_id?: string
  entity_name?: string
  action_description: string
  old_values?: Record<string, unknown>
  new_values?: Record<string, unknown>
  ip_address?: string
  user_agent?: string
  created_date: string
  updated_date: string
}

export interface LegacySystemSettings {
  id: string
  setting_key: string
  setting_value: string
  description?: string
  created_date: string
  updated_date: string
}

// The full shape of a Base44 export JSON file
export interface LegacyExport {
  groups?: LegacyGroup[]
  coaches?: LegacyCoach[]
  holidays?: LegacyHoliday[]
  annualEnrollmentPricing?: LegacyAnnualEnrollmentPricing[]
  healthDeclarationForms?: LegacyHealthDeclarationForm[]
  students?: LegacyStudent[]
  trialLessons?: LegacyTrialLesson[]
  lessons?: LegacyLesson[]
  payments?: LegacyPayment[]
  greenInvoicePayments?: LegacyGreenInvoicePayment[]
  paymentLinks?: LegacyPaymentLink[]
  unmatchedPayments?: LegacyUnmatchedPayment[]
  attendances?: LegacyAttendance[]
  systemSettings?: LegacySystemSettings[]
  userLogs?: LegacyUserLog[]
}
