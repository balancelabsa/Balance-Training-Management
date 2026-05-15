import { Router, type IRouter } from "express";
import { eq, and, ilike, or, desc, sql, ne } from "drizzle-orm";
import {
  db,
  employeesTable,
  departmentsTable,
  jobTitlesTable,
  branchesTable,
  trainingPlansTable,
  examAttemptsTable,
  examsTable,
  competenciesTable,
  certificatesTable,
  auditLogsTable,
  usersTable,
} from "@workspace/db";
import {
  ListEmployeesResponse,
  CreateEmployeeBody,
  UpdateEmployeeBody,
  GetEmployeeParams,
  GetEmployeeResponse,
  GetEmployeeProfileResponse,
  CreateEmployeeAccountBody,
  UpdateEmployeeAccountBody,
  ResetEmployeePasswordBody,
  GetEmployeeAccountResponse,
} from "@workspace/api-zod";
import { audit } from "../lib/audit";
import { hashPassword } from "../lib/auth";
import { requireRole } from "../middlewares/auth";
import { resolveEmployeeScopeFilter, requirePerm, PERMISSIONS } from "../lib/permissions";
import { inArray } from "drizzle-orm";

const ADMIN_ROLES = ["Super Admin", "Quality Manager"];

const router: IRouter = Router();

const employeeSelect = {
  id: employeesTable.id,
  employeeNumber: employeesTable.employeeNumber,
  fullName: employeesTable.fullName,
  fullNameAr: employeesTable.fullNameAr,
  email: employeesTable.email,
  phone: employeesTable.phone,
  departmentId: employeesTable.departmentId,
  departmentName: departmentsTable.name,
  departmentNameAr: departmentsTable.nameAr,
  jobTitleId: employeesTable.jobTitleId,
  jobTitleName: jobTitlesTable.name,
  branchId: employeesTable.branchId,
  branchName: branchesTable.name,
  managerId: employeesTable.managerId,
  managerName: sql<string | null>`null`.as("managerName"),
  hireDate: employeesTable.hireDate,
  status: employeesTable.status,
  qualifications: employeesTable.qualifications,
  licenses: employeesTable.licenses,
  createdAt: employeesTable.createdAt,
};

router.get("/employees", async (req, res): Promise<void> => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const departmentId = req.query.departmentId ? Number(req.query.departmentId) : undefined;
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const scope = req.user
    ? await resolveEmployeeScopeFilter(req.user.id, req.user.role)
    : { unrestricted: true };
  const where = and(
    departmentId ? eq(employeesTable.departmentId, departmentId) : undefined,
    status ? eq(employeesTable.status, status) : undefined,
    search
      ? or(
          ilike(employeesTable.fullName, `%${search}%`),
          ilike(employeesTable.fullNameAr, `%${search}%`),
          ilike(employeesTable.employeeNumber, `%${search}%`),
          ilike(employeesTable.email, `%${search}%`),
        )
      : undefined,
    // Scope filter: if not unrestricted, the row must match at least one of the
    // configured scope dimensions; if no dimensions are configured, deny all.
    scope.unrestricted
      ? undefined
      : (() => {
          const parts: any[] = [];
          if (scope.departmentIds && scope.departmentIds.length > 0)
            parts.push(inArray(employeesTable.departmentId, scope.departmentIds));
          if (scope.branchIds && scope.branchIds.length > 0)
            parts.push(inArray(employeesTable.branchId, scope.branchIds));
          if (scope.jobTitleIds && scope.jobTitleIds.length > 0)
            parts.push(inArray(employeesTable.jobTitleId, scope.jobTitleIds));
          if (parts.length === 0) return sql`false`;
          return or(...parts);
        })(),
  );
  const rows = await db
    .select(employeeSelect)
    .from(employeesTable)
    .leftJoin(departmentsTable, eq(employeesTable.departmentId, departmentsTable.id))
    .leftJoin(jobTitlesTable, eq(employeesTable.jobTitleId, jobTitlesTable.id))
    .leftJoin(branchesTable, eq(employeesTable.branchId, branchesTable.id))
    .where(where)
    .orderBy(desc(employeesTable.id));
  res.json(ListEmployeesResponse.parse(rows));
});

router.post("/employees", requirePerm(PERMISSIONS.EMPLOYEES_CREATE), async (req, res): Promise<void> => {
  const p = CreateEmployeeBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [row] = await db.insert(employeesTable).values(p.data as any).returning();
  await audit(req, "employees", "create", row.id, null, row);
  res.status(201).json(await fetchEmployee(row.id));
});

router.get("/employees/:id", async (req, res): Promise<void> => {
  const params = GetEmployeeParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const emp = await fetchEmployee(params.data.id);
  if (!emp) { res.status(404).json({ error: "Not found" }); return; }
  res.json(GetEmployeeResponse.parse(emp));
});

router.patch("/employees/:id", requirePerm(PERMISSIONS.EMPLOYEES_EDIT), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = UpdateEmployeeBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const cleaned = Object.fromEntries(
    Object.entries(p.data).filter(([, v]) => v !== null && v !== undefined),
  );
  const [row] = await db.update(employeesTable).set(cleaned as any).where(eq(employeesTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  await audit(req, "employees", "update", id, null, row);
  res.json(await fetchEmployee(id));
});

router.delete("/employees/:id", requirePerm(PERMISSIONS.EMPLOYEES_DELETE), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  await db.delete(employeesTable).where(eq(employeesTable.id, id));
  await audit(req, "employees", "delete", id);
  res.status(204).end();
});

router.get("/employees/:id/profile", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const employee = await fetchEmployee(id);
  if (!employee) { res.status(404).json({ error: "Not found" }); return; }

  const targetExpr = sql`${trainingPlansTable.targetEmployeeIds} @> ${JSON.stringify([id])}::jsonb`;
  const trainingPlans = await db
    .select({
      id: trainingPlansTable.id,
      name: trainingPlansTable.name,
      nameAr: trainingPlansTable.nameAr,
      trainingType: trainingPlansTable.trainingType,
      departmentId: trainingPlansTable.departmentId,
      departmentName: departmentsTable.name,
      isMandatory: trainingPlansTable.isMandatory,
      validityMonths: trainingPlansTable.validityMonths,
      requiresExam: trainingPlansTable.requiresExam,
      requiresCompetency: trainingPlansTable.requiresCompetency,
      issuesCertificate: trainingPlansTable.issuesCertificate,
      startDate: trainingPlansTable.startDate,
      endDate: trainingPlansTable.endDate,
      status: trainingPlansTable.status,
      description: trainingPlansTable.description,
      learningOutcomes: trainingPlansTable.learningOutcomes,
      targetEmployeeIds: trainingPlansTable.targetEmployeeIds,
      checklist: trainingPlansTable.checklist,
      createdAt: trainingPlansTable.createdAt,
    })
    .from(trainingPlansTable)
    .leftJoin(departmentsTable, eq(trainingPlansTable.departmentId, departmentsTable.id))
    .where(targetExpr);

  const examsRaw = await db
    .select({
      id: examAttemptsTable.id,
      examId: examAttemptsTable.examId,
      examTitle: examsTable.title,
      employeeId: examAttemptsTable.employeeId,
      employeeName: employeesTable.fullName,
      score: examAttemptsTable.score,
      passed: examAttemptsTable.passed,
      startedAt: examAttemptsTable.startedAt,
      finishedAt: examAttemptsTable.finishedAt,
    })
    .from(examAttemptsTable)
    .innerJoin(examsTable, eq(examAttemptsTable.examId, examsTable.id))
    .innerJoin(employeesTable, eq(examAttemptsTable.employeeId, employeesTable.id))
    .where(eq(examAttemptsTable.employeeId, id))
    .orderBy(desc(examAttemptsTable.finishedAt));
  const exams = examsRaw.map((e) => ({ ...e, score: Number(e.score) }));

  const competencies = await db
    .select({
      id: competenciesTable.id,
      employeeId: competenciesTable.employeeId,
      employeeName: employeesTable.fullName,
      planId: competenciesTable.planId,
      planName: trainingPlansTable.name,
      assessorName: competenciesTable.assessorName,
      method: competenciesTable.method,
      overallResult: competenciesTable.overallResult,
      status: competenciesTable.status,
      assessmentDate: competenciesTable.assessmentDate,
      nextAssessmentDate: competenciesTable.nextAssessmentDate,
      notes: competenciesTable.notes,
      actionPlan: competenciesTable.actionPlan,
      criteria: competenciesTable.criteria,
      createdAt: competenciesTable.createdAt,
    })
    .from(competenciesTable)
    .innerJoin(employeesTable, eq(competenciesTable.employeeId, employeesTable.id))
    .innerJoin(trainingPlansTable, eq(competenciesTable.planId, trainingPlansTable.id))
    .where(eq(competenciesTable.employeeId, id))
    .orderBy(desc(competenciesTable.createdAt));

  const certificates = await db
    .select({
      id: certificatesTable.id,
      certificateNumber: certificatesTable.certificateNumber,
      employeeId: certificatesTable.employeeId,
      employeeName: employeesTable.fullName,
      employeeNameAr: employeesTable.fullNameAr,
      planId: certificatesTable.planId,
      planName: trainingPlansTable.name,
      planNameAr: trainingPlansTable.nameAr,
      departmentName: departmentsTable.name,
      trainerName: certificatesTable.trainerName,
      approvedBy: certificatesTable.approvedBy,
      issuedAt: certificatesTable.issuedAt,
      expiresAt: certificatesTable.expiresAt,
      issuedBy: certificatesTable.issuedBy,
      qrToken: certificatesTable.qrToken,
    })
    .from(certificatesTable)
    .innerJoin(employeesTable, eq(certificatesTable.employeeId, employeesTable.id))
    .innerJoin(trainingPlansTable, eq(certificatesTable.planId, trainingPlansTable.id))
    .leftJoin(departmentsTable, eq(trainingPlansTable.departmentId, departmentsTable.id))
    .where(eq(certificatesTable.employeeId, id))
    .orderBy(desc(certificatesTable.issuedAt));

  const auditLogs = await db
    .select()
    .from(auditLogsTable)
    .where(and(eq(auditLogsTable.module, "employees"), eq(auditLogsTable.entityId, id)))
    .orderBy(desc(auditLogsTable.createdAt))
    .limit(50);

  res.json(
    GetEmployeeProfileResponse.parse({
      employee,
      trainingPlans,
      exams,
      competencies,
      certificates,
      auditLogs,
    }),
  );
});

// ============= Employee Account Management =============

const accountSelect = {
  userId: usersTable.id,
  username: usersTable.username,
  email: usersTable.email,
  active: usersTable.active,
  lastLoginAt: usersTable.lastLoginAt,
  createdAt: usersTable.createdAt,
};

async function loadAccount(employeeId: number) {
  const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, employeeId));
  if (!emp) return null;
  const [u] = await db.select(accountSelect).from(usersTable).where(eq(usersTable.employeeId, employeeId));
  if (!u) {
    return {
      employeeId,
      hasAccount: false,
      userId: null,
      username: null,
      email: emp.email ?? null,
      active: null,
      lastLoginAt: null,
      createdAt: null,
    };
  }
  return {
    employeeId,
    hasAccount: true,
    userId: u.userId,
    username: u.username ?? null,
    email: u.email,
    active: u.active,
    lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : null,
    createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : null,
  };
}

router.get("/employees/:id/account", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const acc = await loadAccount(id);
  if (!acc) { res.status(404).json({ error: "Employee not found" }); return; }
  res.json(GetEmployeeAccountResponse.parse(acc));
});

router.post("/employees/:id/account", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = CreateEmployeeAccountBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const username = p.data.username.trim();
  const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, id));
  if (!emp) { res.status(404).json({ error: "Employee not found" }); return; }
  const [existing] = await db.select().from(usersTable).where(eq(usersTable.employeeId, id));
  if (existing) { res.status(409).json({ error: "Account already exists" }); return; }
  const [conflict] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(or(eq(usersTable.username, username), eq(usersTable.email, emp.email)));
  if (conflict) { res.status(409).json({ error: "Username or email already in use" }); return; }
  const passwordHash = await hashPassword(p.data.password);
  const [u] = await db.insert(usersTable).values({
    email: emp.email,
    username,
    passwordHash,
    fullName: emp.fullName,
    role: "Employee",
    active: true,
    employeeId: id,
  }).returning();
  await audit(req, "users", "create-employee-account", u.id, null, { username, employeeId: id });
  const acc = await loadAccount(id);
  res.status(201).json(GetEmployeeAccountResponse.parse(acc));
});

router.patch("/employees/:id/account", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = UpdateEmployeeAccountBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [u] = await db.select().from(usersTable).where(eq(usersTable.employeeId, id));
  if (!u) { res.status(404).json({ error: "Account not found" }); return; }
  const patch: Record<string, unknown> = {};
  if (typeof p.data.active === "boolean") patch.active = p.data.active;
  if (p.data.username) {
    const username = p.data.username.trim();
    const [conflict] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(eq(usersTable.username, username), ne(usersTable.id, u.id)));
    if (conflict) { res.status(409).json({ error: "Username already in use" }); return; }
    patch.username = username;
  }
  if (Object.keys(patch).length > 0) {
    await db.update(usersTable).set(patch).where(eq(usersTable.id, u.id));
    await audit(req, "users", "update-employee-account", u.id, null, patch);
  }
  const acc = await loadAccount(id);
  res.json(GetEmployeeAccountResponse.parse(acc));
});

router.delete("/employees/:id/account", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [u] = await db.select().from(usersTable).where(eq(usersTable.employeeId, id));
  if (!u) { res.status(404).json({ error: "Account not found" }); return; }
  await db.delete(usersTable).where(eq(usersTable.id, u.id));
  await audit(req, "users", "delete-employee-account", u.id, null, { employeeId: id });
  res.status(204).end();
});

router.post("/employees/:id/account/reset-password", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = ResetEmployeePasswordBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [u] = await db.select().from(usersTable).where(eq(usersTable.employeeId, id));
  if (!u) { res.status(404).json({ error: "Account not found" }); return; }
  const passwordHash = await hashPassword(p.data.password);
  await db.update(usersTable).set({ passwordHash }).where(eq(usersTable.id, u.id));
  await audit(req, "users", "reset-employee-password", u.id);
  const acc = await loadAccount(id);
  res.json(GetEmployeeAccountResponse.parse(acc));
});

async function fetchEmployee(id: number) {
  const [row] = await db
    .select(employeeSelect)
    .from(employeesTable)
    .leftJoin(departmentsTable, eq(employeesTable.departmentId, departmentsTable.id))
    .leftJoin(jobTitlesTable, eq(employeesTable.jobTitleId, jobTitlesTable.id))
    .leftJoin(branchesTable, eq(employeesTable.branchId, branchesTable.id))
    .where(eq(employeesTable.id, id));
  return row ?? null;
}

export default router;
