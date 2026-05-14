import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  date,
  numeric,
  jsonb,
  primaryKey,
} from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  username: text("username").unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  role: text("role").notNull().default("Employee"),
  active: boolean("active").notNull().default(true),
  employeeId: integer("employee_id"),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessionsTable = pgTable("sessions", {
  token: text("token").primaryKey(),
  userId: integer("user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const departmentsTable = pgTable("departments", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const branchesTable = pgTable("branches", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
});

export const jobTitlesTable = pgTable("job_titles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
});

export const employeesTable = pgTable("employees", {
  id: serial("id").primaryKey(),
  employeeNumber: text("employee_number").notNull().unique(),
  fullName: text("full_name").notNull(),
  fullNameAr: text("full_name_ar").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  departmentId: integer("department_id"),
  jobTitleId: integer("job_title_id"),
  branchId: integer("branch_id"),
  managerId: integer("manager_id"),
  hireDate: date("hire_date"),
  status: text("status").notNull().default("Active"),
  qualifications: text("qualifications"),
  licenses: text("licenses"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const trainingPlansTable = pgTable("training_plans", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
  trainingType: text("training_type").notNull(),
  riskLevel: text("risk_level").notNull().default("Low"),
  departmentId: integer("department_id"),
  isMandatory: boolean("is_mandatory").notNull().default(false),
  validityMonths: integer("validity_months"),
  requiresSopAck: boolean("requires_sop_ack").notNull().default(false),
  requiresExam: boolean("requires_exam").notNull().default(false),
  requiresCompetency: boolean("requires_competency").notNull().default(false),
  requiresApproval: boolean("requires_approval").notNull().default(false),
  issuesCertificate: boolean("issues_certificate").notNull().default(false),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  status: text("status").notNull().default("Active"),
  description: text("description"),
  learningOutcomes: text("learning_outcomes"),
  targetEmployeeIds: jsonb("target_employee_ids").$type<number[]>().notNull().default([]),
  checklist: text("checklist"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const trainingSessionsTable = pgTable("training_sessions", {
  id: serial("id").primaryKey(),
  planId: integer("plan_id").notNull(),
  trainerName: text("trainer_name").notNull(),
  sessionDate: timestamp("session_date", { withTimezone: true }).notNull(),
  location: text("location").notNull(),
  notes: text("notes"),
  status: text("status").notNull().default("Scheduled"),
});

export const attendanceTable = pgTable("attendance", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull(),
  employeeId: integer("employee_id").notNull(),
  present: boolean("present").notNull().default(false),
});

export const trainingVideosTable = pgTable("training_videos", {
  id: serial("id").primaryKey(),
  titleEn: text("title_en").notNull(),
  titleAr: text("title_ar").notNull(),
  description: text("description"),
  googleDriveUrl: text("google_drive_url").notNull(),
  driveFileId: text("drive_file_id"),
  departmentId: integer("department_id"),
  jobTitleIds: jsonb("job_title_ids").$type<number[]>().notNull().default([]),
  isMandatory: boolean("is_mandatory").notNull().default(true),
  durationMinutes: integer("duration_minutes").notNull().default(15),
  startDate: date("start_date").notNull(),
  dueDate: date("due_date").notNull(),
  status: text("status").notNull().default("Draft"),
  attachments: jsonb("attachments").$type<Array<{ name: string; url: string }>>().notNull().default([]),
  planId: integer("plan_id"),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const videoAssignmentsTable = pgTable("video_assignments", {
  id: serial("id").primaryKey(),
  videoId: integer("video_id").notNull(),
  employeeId: integer("employee_id").notNull(),
  examId: integer("exam_id"),
  assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  dueDate: date("due_date").notNull(),
  viewStatus: text("view_status").notNull().default("NotStarted"),
  openCount: integer("open_count").notNull().default(0),
  firstOpenedAt: timestamp("first_opened_at", { withTimezone: true }),
  lastOpenedAt: timestamp("last_opened_at", { withTimezone: true }),
  examStatus: text("exam_status").notNull().default("NotAttempted"),
  attemptsUsed: integer("attempts_used").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(3),
  lastScore: numeric("last_score"),
  finalStatus: text("final_status").notNull().default("Pending"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  assignmentKind: text("assignment_kind").notNull().default("Initial"),
  correctiveTriggerId: integer("corrective_trigger_id"),
});

export const examsTable = pgTable("exams", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  planId: integer("plan_id").notNull(),
  videoId: integer("video_id"),
  durationMinutes: integer("duration_minutes").notNull().default(30),
  passingScore: numeric("passing_score").notNull().default("70"),
  attemptsAllowed: integer("attempts_allowed").notNull().default(3),
  questions: jsonb("questions").$type<Array<{
    id: number;
    text: string;
    kind: string;
    options: string[];
    correctIndex: number;
  }>>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const examAttemptsTable = pgTable("exam_attempts", {
  id: serial("id").primaryKey(),
  examId: integer("exam_id").notNull(),
  employeeId: integer("employee_id").notNull(),
  score: numeric("score").notNull(),
  passed: boolean("passed").notNull(),
  answers: jsonb("answers").$type<Array<{ questionId: number; selectedIndex: number }>>().notNull().default([]),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }).notNull().defaultNow(),
});

export const competenciesTable = pgTable("competencies", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  planId: integer("plan_id").notNull(),
  assessorName: text("assessor_name").notNull(),
  method: text("method").notNull(),
  overallResult: text("overall_result").notNull(),
  status: text("status").notNull().default("Pending"),
  assessmentDate: date("assessment_date").notNull(),
  nextAssessmentDate: date("next_assessment_date"),
  notes: text("notes"),
  actionPlan: text("action_plan"),
  criteria: jsonb("criteria").$type<Array<{ name: string; result: string; notes?: string | null }>>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const certificatesTable = pgTable("certificates", {
  id: serial("id").primaryKey(),
  certificateNumber: text("certificate_number").notNull().unique(),
  employeeId: integer("employee_id").notNull(),
  planId: integer("plan_id").notNull(),
  trainerName: text("trainer_name"),
  approvedBy: text("approved_by"),
  issuedBy: text("issued_by").notNull(),
  qrToken: text("qr_token").notNull().unique(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
});

export const notificationsTable = pgTable("notifications", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  read: boolean("read").notNull().default(false),
  targetUserId: integer("target_user_id"),
  link: text("link"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLogsTable = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  userName: text("user_name").notNull(),
  action: text("action").notNull(),
  module: text("module").notNull(),
  entityId: integer("entity_id"),
  ipAddress: text("ip_address"),
  oldData: text("old_data"),
  newData: text("new_data"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ===== SOP / Document Control =====
export const sopDocumentsTable = pgTable("sop_documents", {
  id: serial("id").primaryKey(),
  documentNumber: text("document_number").notNull(),
  titleEn: text("title_en").notNull(),
  titleAr: text("title_ar").notNull(),
  version: text("version").notNull().default("1.0"),
  approvedDate: date("approved_date"),
  effectiveDate: date("effective_date"),
  nextReviewDate: date("next_review_date"),
  departmentId: integer("department_id"),
  jobTitleIds: jsonb("job_title_ids").$type<number[]>().notNull().default([]),
  fileUrl: text("file_url"),
  ownerName: text("owner_name"),
  status: text("status").notNull().default("Active"),
  signatureRequired: boolean("signature_required").notNull().default(true),
  examRequired: boolean("exam_required").notNull().default(false),
  retrainOnNewVersion: boolean("retrain_on_new_version").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sopAcknowledgmentsTable = pgTable("sop_acknowledgments", {
  id: serial("id").primaryKey(),
  sopId: integer("sop_id").notNull(),
  employeeId: integer("employee_id").notNull(),
  versionAcknowledged: text("version_acknowledged").notNull(),
  signatureName: text("signature_name").notNull(),
  signedAt: timestamp("signed_at", { withTimezone: true }),
  ipAddress: text("ip_address"),
  status: text("status").notNull().default("Pending"),
  assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
});

// ===== Onboarding =====
export const onboardingTemplatesTable = pgTable("onboarding_templates", {
  id: serial("id").primaryKey(),
  nameEn: text("name_en").notNull(),
  nameAr: text("name_ar").notNull(),
  departmentId: integer("department_id"),
  jobTitleId: integer("job_title_id"),
  items: jsonb("items").$type<Array<{
    titleEn: string;
    titleAr: string;
    kind: string;
    mandatory: boolean;
    planId?: number | null;
    sopId?: number | null;
    days?: number;
  }>>().notNull().default([]),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const employeeOnboardingTable = pgTable("employee_onboarding", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  templateId: integer("template_id").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  status: text("status").notNull().default("InProgress"),
  itemStates: jsonb("item_states").$type<Array<{
    index: number;
    status: string;
    completedAt?: string | null;
    notes?: string | null;
  }>>().notNull().default([]),
});

// ===== Authorized Tasks / Scope of Practice =====
export const authorizedTasksTable = pgTable("authorized_tasks", {
  id: serial("id").primaryKey(),
  nameEn: text("name_en").notNull(),
  nameAr: text("name_ar").notNull(),
  departmentId: integer("department_id"),
  jobTitleIds: jsonb("job_title_ids").$type<number[]>().notNull().default([]),
  riskLevel: text("risk_level").notNull().default("Medium"),
  requiredPlanIds: jsonb("required_plan_ids").$type<number[]>().notNull().default([]),
  requiredCompetencyPlanIds: jsonb("required_competency_plan_ids").$type<number[]>().notNull().default([]),
  description: text("description"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const employeeTaskAuthorizationsTable = pgTable("employee_task_authorizations", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  taskId: integer("task_id").notNull(),
  status: text("status").notNull().default("PendingTraining"),
  authorizedAt: timestamp("authorized_at", { withTimezone: true }),
  authorizedBy: text("authorized_by"),
  suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  suspendedBy: text("suspended_by"),
  suspensionReason: text("suspension_reason"),
  suspensionEndsAt: timestamp("suspension_ends_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  notes: text("notes"),
});

// ===== Corrective Retraining Triggers =====
export const correctiveTriggersTable = pgTable("corrective_triggers", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  reason: text("reason").notNull(),
  riskLevel: text("risk_level").notNull().default("Medium"),
  description: text("description"),
  recommendedPlanId: integer("recommended_plan_id"),
  recommendedExamId: integer("recommended_exam_id"),
  responsibleUserId: integer("responsible_user_id"),
  dueDate: date("due_date"),
  actionRequired: text("action_required"),
  executionStatus: text("execution_status").notNull().default("Open"),
  qualityNotes: text("quality_notes"),
  retrainingResult: text("retraining_result"),
  attachments: jsonb("attachments").$type<Array<{ name: string; url: string }>>().notNull().default([]),
  suspendedTaskId: integer("suspended_task_id"),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  videoAssignmentId: integer("video_assignment_id"),
  closeReason: text("close_reason"),
  closedBy: integer("closed_by"),
});

// ===== Training Effectiveness Evaluation =====
export const trainingEffectivenessTable = pgTable("training_effectiveness", {
  id: serial("id").primaryKey(),
  planId: integer("plan_id").notNull(),
  employeeId: integer("employee_id").notNull(),
  scheduledFor: date("scheduled_for"),
  evaluatedAt: timestamp("evaluated_at", { withTimezone: true }),
  evaluatorName: text("evaluator_name"),
  errorsBefore: integer("errors_before"),
  errorsAfter: integer("errors_after"),
  nonconformities: integer("nonconformities"),
  sopCompliance: text("sop_compliance"),
  supervisorNotes: text("supervisor_notes"),
  result: text("result"),
  actionPlan: text("action_plan"),
  status: text("status").notNull().default("Scheduled"),
});

// ===== Knowledge Library =====
export const knowledgeAssetsTable = pgTable("knowledge_assets", {
  id: serial("id").primaryKey(),
  titleEn: text("title_en").notNull(),
  titleAr: text("title_ar").notNull(),
  assetType: text("asset_type").notNull(),
  version: text("version").notNull().default("1.0"),
  departmentId: integer("department_id"),
  jobTitleIds: jsonb("job_title_ids").$type<number[]>().notNull().default([]),
  approvedDate: date("approved_date"),
  effectiveDate: date("effective_date"),
  nextReviewDate: date("next_review_date"),
  ownerName: text("owner_name"),
  status: text("status").notNull().default("Active"),
  fileUrl: text("file_url"),
  isMandatory: boolean("is_mandatory").notNull().default(false),
  signatureRequired: boolean("signature_required").notNull().default(false),
  examRequired: boolean("exam_required").notNull().default(false),
  linkedPlanIds: jsonb("linked_plan_ids").$type<number[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ===== Approvals (training final sign-off) =====
export const trainingApprovalsTable = pgTable("training_approvals", {
  id: serial("id").primaryKey(),
  videoAssignmentId: integer("video_assignment_id"),
  planId: integer("plan_id").notNull(),
  employeeId: integer("employee_id").notNull(),
  approverRole: text("approver_role").notNull(),
  approverName: text("approver_name"),
  decision: text("decision").notNull().default("Pending"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
});

export const licenseTable = pgTable("license", {
  id: serial("id").primaryKey(),
  status: text("status").notNull().default("active"),
  paymentDueDate: date("payment_due_date"),
  renewalEndDate: date("renewal_end_date"),
  reminderDays: integer("reminder_days").notNull().default(14),
  gracePeriodDays: integer("grace_period_days").notNull().default(7),
  paymentMessageEn: text("payment_message_en"),
  paymentMessageAr: text("payment_message_ar"),
  lockedAt: timestamp("locked_at", { withTimezone: true }),
  lockedBy: text("locked_by"),
  lockReason: text("lock_reason"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rolePermissionsTable = pgTable(
  "role_permissions",
  {
    role: text("role").notNull(),
    permKey: text("perm_key").notNull(),
    allowed: boolean("allowed").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.role, t.permKey] }),
  }),
);

export const userScopesTable = pgTable("user_scopes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  scopeType: text("scope_type").notNull(), // 'all' | 'department' | 'branch' | 'job_title'
  scopeId: integer("scope_id"),
});

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  labName: text("lab_name").notNull().default("Balance Medical Laboratories"),
  labNameAr: text("lab_name_ar").notNull().default("مختبرات بالانس الطبية"),
  logoUrl: text("logo_url"),
  signatureUrl: text("signature_url"),
  stampUrl: text("stamp_url"),
  directorName: text("director_name"),
  directorTitle: text("director_title"),
  qmName: text("qm_name"),
  qmTitle: text("qm_title"),
  accreditationText: text("accreditation_text"),
  certificateFooter: text("certificate_footer"),
  defaultCompetencyValidityMonths: integer("default_competency_validity_months").notNull().default(12),
  defaultPassingScore: numeric("default_passing_score").notNull().default("70"),
  emailNotificationsEnabled: boolean("email_notifications_enabled").notNull().default(false),
});
