import { Router, type IRouter } from "express";
import { eq, and, gt, lt, desc } from "drizzle-orm";
import {
  db,
  employeesTable,
  departmentsTable,
  certificatesTable,
  competenciesTable,
  trainingPlansTable,
} from "@workspace/db";
import {
  ReportTrainingByEmployeeResponse,
  ReportExpiringCompetenciesResponse,
} from "@workspace/api-zod";
import { sql } from "drizzle-orm";
import { requirePerm, PERMISSIONS } from "../lib/permissions";

const router: IRouter = Router();

router.get("/reports/training-by-employee", requirePerm(PERMISSIONS.REPORTS_VIEW), async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      employeeId: employeesTable.id,
      employeeName: employeesTable.fullName,
      departmentName: sql<string>`coalesce(${departmentsTable.name}, '-')`,
      certificatesEarned: sql<number>`(select count(*)::int from ${certificatesTable} where ${certificatesTable.employeeId} = ${employeesTable.id})`,
    })
    .from(employeesTable)
    .leftJoin(departmentsTable, eq(employeesTable.departmentId, departmentsTable.id))
    .orderBy(employeesTable.id);

  const result = rows.map((r) => ({
    employeeId: r.employeeId,
    employeeName: r.employeeName,
    departmentName: r.departmentName,
    plansAssigned: 0,
    plansCompleted: r.certificatesEarned,
    certificatesEarned: r.certificatesEarned,
  }));

  // Plans assigned via targetEmployeeIds
  const plans = await db.select({ id: trainingPlansTable.id, t: trainingPlansTable.targetEmployeeIds }).from(trainingPlansTable);
  for (const r of result) {
    r.plansAssigned = plans.filter((p) => Array.isArray(p.t) && p.t.includes(r.employeeId)).length;
  }
  res.json(ReportTrainingByEmployeeResponse.parse(result));
});

router.get("/reports/expiring-competencies", requirePerm(PERMISSIONS.REPORTS_VIEW), async (req, res): Promise<void> => {
  const days = req.query.daysAhead ? Number(req.query.daysAhead) : 60;
  const now = new Date();
  const ahead = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const rows = await db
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
    .where(and(
      gt(competenciesTable.nextAssessmentDate, now.toISOString().slice(0, 10)),
      lt(competenciesTable.nextAssessmentDate, ahead.toISOString().slice(0, 10)),
    ))
    .orderBy(competenciesTable.nextAssessmentDate);
  res.json(ReportExpiringCompetenciesResponse.parse(rows));
});

export default router;
