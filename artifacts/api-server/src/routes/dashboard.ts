import { Router, type IRouter } from "express";
import { sql, eq, and, lt, gt, desc, count } from "drizzle-orm";
import {
  db,
  employeesTable,
  departmentsTable,
  competenciesTable,
  certificatesTable,
  examAttemptsTable,
  trainingSessionsTable,
  trainingPlansTable,
  auditLogsTable,
} from "@workspace/db";
import {
  GetDashboardStatsResponse,
  GetDepartmentComplianceResponse,
  GetCompetencyStatusResponse,
  GetRecentActivityResponse,
  GetUpcomingTrainingsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/stats", async (_req, res): Promise<void> => {
  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [emp] = await db.select({ c: count() }).from(employeesTable);
  const trainedRows = await db
    .selectDistinct({ id: certificatesTable.employeeId })
    .from(certificatesTable);
  const trainedEmployees = trainedRows.length;
  const totalEmployees = emp?.c ?? 0;
  const notCompletedEmployees = Math.max(0, totalEmployees - trainedEmployees);

  const expiredRows = await db
    .select({ c: count() })
    .from(competenciesTable)
    .where(lt(competenciesTable.nextAssessmentDate, now.toISOString().slice(0, 10)));
  const expiringSoonRows = await db
    .select({ c: count() })
    .from(competenciesTable)
    .where(and(
      gt(competenciesTable.nextAssessmentDate, now.toISOString().slice(0, 10)),
      lt(competenciesTable.nextAssessmentDate, in30.toISOString().slice(0, 10)),
    ));

  const [examTotals] = await db.select({ c: count() }).from(examAttemptsTable);
  const [examPassed] = await db
    .select({ c: count() })
    .from(examAttemptsTable)
    .where(eq(examAttemptsTable.passed, true));
  const passRate = examTotals.c > 0 ? Math.round((examPassed.c / examTotals.c) * 1000) / 10 : 0;

  const [issued] = await db.select({ c: count() }).from(certificatesTable);
  const [trainingsThisMonth] = await db
    .select({ c: count() })
    .from(trainingSessionsTable)
    .where(gt(trainingSessionsTable.sessionDate, startOfMonth));

  res.json(
    GetDashboardStatsResponse.parse({
      totalEmployees,
      trainedEmployees,
      notCompletedEmployees,
      expiredCompetencies: expiredRows[0]?.c ?? 0,
      expiringSoonCompetencies: expiringSoonRows[0]?.c ?? 0,
      completedExams: examTotals.c,
      passRate,
      issuedCertificates: issued.c,
      trainingsThisMonth: trainingsThisMonth.c,
    }),
  );
});

router.get("/dashboard/department-compliance", async (_req, res): Promise<void> => {
  const departments = await db.select().from(departmentsTable);
  const result = [] as any[];
  for (const d of departments) {
    const [tot] = await db
      .select({ c: count() })
      .from(employeesTable)
      .where(eq(employeesTable.departmentId, d.id));
    const completedRows = await db
      .selectDistinct({ id: certificatesTable.employeeId })
      .from(certificatesTable)
      .innerJoin(employeesTable, eq(certificatesTable.employeeId, employeesTable.id))
      .where(eq(employeesTable.departmentId, d.id));
    const completed = completedRows.length;
    const total = tot?.c ?? 0;
    result.push({
      departmentId: d.id,
      name: d.name,
      nameAr: d.nameAr,
      completed,
      total,
      complianceRate: total > 0 ? Math.round((completed / total) * 1000) / 10 : 0,
    });
  }
  res.json(GetDepartmentComplianceResponse.parse(result));
});

router.get("/dashboard/competency-status", async (_req, res): Promise<void> => {
  const rows = await db
    .select({ status: competenciesTable.status, c: count() })
    .from(competenciesTable)
    .groupBy(competenciesTable.status);
  res.json(GetCompetencyStatusResponse.parse(rows.map((r) => ({ status: r.status, count: r.c }))));
});

router.get("/dashboard/recent-activity", async (_req, res): Promise<void> => {
  const rows = await db.select().from(auditLogsTable).orderBy(desc(auditLogsTable.createdAt)).limit(10);
  res.json(GetRecentActivityResponse.parse(rows));
});

router.get("/dashboard/upcoming-trainings", async (_req, res): Promise<void> => {
  const now = new Date();
  const rows = await db
    .select({
      id: trainingSessionsTable.id,
      planId: trainingSessionsTable.planId,
      planName: trainingPlansTable.name,
      trainerName: trainingSessionsTable.trainerName,
      sessionDate: trainingSessionsTable.sessionDate,
      location: trainingSessionsTable.location,
      notes: trainingSessionsTable.notes,
      status: trainingSessionsTable.status,
    })
    .from(trainingSessionsTable)
    .innerJoin(trainingPlansTable, eq(trainingSessionsTable.planId, trainingPlansTable.id))
    .where(gt(trainingSessionsTable.sessionDate, now))
    .orderBy(trainingSessionsTable.sessionDate)
    .limit(10);
  res.json(GetUpcomingTrainingsResponse.parse(rows));
});

export default router;
