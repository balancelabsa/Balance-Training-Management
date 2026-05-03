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
} from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  role: text("role").notNull().default("Employee"),
  active: boolean("active").notNull().default(true),
  employeeId: integer("employee_id"),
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
  departmentId: integer("department_id"),
  isMandatory: boolean("is_mandatory").notNull().default(false),
  validityMonths: integer("validity_months"),
  requiresExam: boolean("requires_exam").notNull().default(false),
  requiresCompetency: boolean("requires_competency").notNull().default(false),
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

export const examsTable = pgTable("exams", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  planId: integer("plan_id").notNull(),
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

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  labName: text("lab_name").notNull().default("Balance Medical Laboratories"),
  labNameAr: text("lab_name_ar").notNull().default("مختبرات بالانس الطبية"),
  logoUrl: text("logo_url"),
  defaultCompetencyValidityMonths: integer("default_competency_validity_months").notNull().default(12),
  defaultPassingScore: numeric("default_passing_score").notNull().default("70"),
  emailNotificationsEnabled: boolean("email_notifications_enabled").notNull().default(false),
});
