import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, trainingPlansTable, departmentsTable } from "@workspace/db";
import {
  ListTrainingPlansResponse,
  CreateTrainingPlanBody,
  GetTrainingPlanResponse,
  UpdateTrainingPlanBody,
} from "@workspace/api-zod";
import { audit } from "../lib/audit";
import { requirePerm, PERMISSIONS } from "../lib/permissions";

const router: IRouter = Router();

const planSelect = {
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
};

router.get("/training-plans", async (req, res): Promise<void> => {
  const departmentId = req.query.departmentId ? Number(req.query.departmentId) : undefined;
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const where = and(
    departmentId ? eq(trainingPlansTable.departmentId, departmentId) : undefined,
    status ? eq(trainingPlansTable.status, status) : undefined,
  );
  const rows = await db
    .select(planSelect)
    .from(trainingPlansTable)
    .leftJoin(departmentsTable, eq(trainingPlansTable.departmentId, departmentsTable.id))
    .where(where)
    .orderBy(desc(trainingPlansTable.createdAt));
  res.json(ListTrainingPlansResponse.parse(rows));
});

router.post("/training-plans", requirePerm(PERMISSIONS.TRAINING_CREATE), async (req, res): Promise<void> => {
  const p = CreateTrainingPlanBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const data: any = { ...p.data };
  if (data.targetEmployeeIds == null) data.targetEmployeeIds = [];
  const [row] = await db.insert(trainingPlansTable).values(data).returning();
  await audit(req, "trainingPlans", "create", row.id, null, row);
  res.status(201).json(await fetchPlan(row.id));
});

router.get("/training-plans/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const row = await fetchPlan(id);
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(GetTrainingPlanResponse.parse(row));
});

router.patch("/training-plans/:id", requirePerm(PERMISSIONS.TRAINING_EDIT), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = UpdateTrainingPlanBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [existing] = await db.select().from(trainingPlansTable).where(eq(trainingPlansTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const cleaned: any = Object.fromEntries(
    Object.entries(p.data).filter(([, v]) => v !== null && v !== undefined),
  );
  // Editing an Active/Completed plan requires a documented reason.
  const isProtected = existing.status === "Active" || existing.status === "Completed";
  const reason = typeof (req.body as any)?.editReason === "string" ? (req.body as any).editReason.trim() : "";
  if (isProtected && reason.length < 5) {
    res.status(400).json({ error: "editReasonRequired", message: "An edit reason (5+ chars) is required for active/completed plans." });
    return;
  }
  const [row] = await db.update(trainingPlansTable).set(cleaned).where(eq(trainingPlansTable.id, id)).returning();
  await audit(req, "trainingPlans", "update", id, existing, row);
  res.json(await fetchPlan(id));
});

router.delete("/training-plans/:id", requirePerm(PERMISSIONS.TRAINING_DELETE), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [existing] = await db.select().from(trainingPlansTable).where(eq(trainingPlansTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  // Preserve plans that have produced results: archive (status=Suspended) instead of hard delete.
  if (existing.status === "Active" || existing.status === "Completed") {
    res.status(409).json({ error: "Active/completed plans cannot be deleted; suspend instead to preserve linked results." });
    return;
  }
  await db.delete(trainingPlansTable).where(eq(trainingPlansTable.id, id));
  await audit(req, "trainingPlans", "delete", id, existing, null);
  res.status(204).end();
});

async function fetchPlan(id: number) {
  const [row] = await db
    .select(planSelect)
    .from(trainingPlansTable)
    .leftJoin(departmentsTable, eq(trainingPlansTable.departmentId, departmentsTable.id))
    .where(eq(trainingPlansTable.id, id));
  return row ?? null;
}

export default router;
