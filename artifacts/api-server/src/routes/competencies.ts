import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, competenciesTable, employeesTable, trainingPlansTable } from "@workspace/db";
import {
  ListCompetenciesResponse,
  CreateCompetencyBody,
  GetCompetencyResponse,
  UpdateCompetencyBody,
} from "@workspace/api-zod";
import { audit } from "../lib/audit";
import { requirePerm, PERMISSIONS } from "../lib/permissions";

const router: IRouter = Router();

const sel = {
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
};

router.get("/competencies", async (req, res): Promise<void> => {
  const employeeId = req.query.employeeId ? Number(req.query.employeeId) : undefined;
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const where = and(
    employeeId ? eq(competenciesTable.employeeId, employeeId) : undefined,
    status ? eq(competenciesTable.status, status) : undefined,
  );
  const rows = await db
    .select(sel)
    .from(competenciesTable)
    .innerJoin(employeesTable, eq(competenciesTable.employeeId, employeesTable.id))
    .innerJoin(trainingPlansTable, eq(competenciesTable.planId, trainingPlansTable.id))
    .where(where)
    .orderBy(desc(competenciesTable.createdAt));
  res.json(ListCompetenciesResponse.parse(rows));
});

router.post("/competencies", requirePerm(PERMISSIONS.TRAINING_CREATE), async (req, res): Promise<void> => {
  const p = CreateCompetencyBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [row] = await db.insert(competenciesTable).values({
    employeeId: p.data.employeeId,
    planId: p.data.planId,
    assessorName: p.data.assessorName,
    method: p.data.method,
    overallResult: p.data.overallResult,
    status: "Pending",
    assessmentDate: p.data.assessmentDate,
    nextAssessmentDate: p.data.nextAssessmentDate ?? null,
    notes: p.data.notes ?? null,
    actionPlan: p.data.actionPlan ?? null,
    criteria: p.data.criteria as any,
  } as any).returning();
  await audit(req, "competencies", "create", row.id, null, row);
  res.status(201).json(await fetchCompetency(row.id));
});

router.get("/competencies/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const row = await fetchCompetency(id);
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(GetCompetencyResponse.parse(row));
});

router.patch("/competencies/:id", requirePerm(PERMISSIONS.TRAINING_EDIT), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = UpdateCompetencyBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [existing] = await db.select().from(competenciesTable).where(eq(competenciesTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  // Approved assessments are protected; an edit reason is mandatory.
  const isProtected = existing.status === "Approved";
  const reason = typeof (req.body as any)?.editReason === "string" ? (req.body as any).editReason.trim() : "";
  if (isProtected && reason.length < 5) {
    res.status(400).json({ error: "editReasonRequired", message: "An edit reason (5+ chars) is required for approved competencies." });
    return;
  }
  const cleaned: any = Object.fromEntries(
    Object.entries(p.data).filter(([, v]) => v !== null && v !== undefined),
  );
  const [row] = await db.update(competenciesTable).set(cleaned).where(eq(competenciesTable.id, id)).returning();
  await audit(req, "competencies", "update", id, existing, row);
  res.json(await fetchCompetency(id));
});

router.post("/competencies/:id/approve", requirePerm(PERMISSIONS.TRAINING_EDIT), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [row] = await db.update(competenciesTable).set({ status: "Approved" }).where(eq(competenciesTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  await audit(req, "competencies", "approve", id);
  res.json(await fetchCompetency(id));
});

async function fetchCompetency(id: number) {
  const [row] = await db
    .select(sel)
    .from(competenciesTable)
    .innerJoin(employeesTable, eq(competenciesTable.employeeId, employeesTable.id))
    .innerJoin(trainingPlansTable, eq(competenciesTable.planId, trainingPlansTable.id))
    .where(eq(competenciesTable.id, id));
  return row ?? null;
}

export default router;
