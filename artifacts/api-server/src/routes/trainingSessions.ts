import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import {
  db,
  trainingSessionsTable,
  trainingPlansTable,
  attendanceTable,
  employeesTable,
} from "@workspace/db";
import {
  ListTrainingSessionsResponse,
  CreateTrainingSessionBody,
  GetTrainingSessionResponse,
  UpdateTrainingSessionBody,
  RecordAttendanceBody,
} from "@workspace/api-zod";
import { audit } from "../lib/audit";
import { requirePerm, PERMISSIONS } from "../lib/permissions";

const router: IRouter = Router();

const sessSelect = {
  id: trainingSessionsTable.id,
  planId: trainingSessionsTable.planId,
  planName: trainingPlansTable.name,
  trainerName: trainingSessionsTable.trainerName,
  sessionDate: trainingSessionsTable.sessionDate,
  location: trainingSessionsTable.location,
  notes: trainingSessionsTable.notes,
  status: trainingSessionsTable.status,
};

router.get("/training-sessions", async (req, res): Promise<void> => {
  const planId = req.query.planId ? Number(req.query.planId) : undefined;
  const where = planId ? eq(trainingSessionsTable.planId, planId) : undefined;
  const rows = await db
    .select(sessSelect)
    .from(trainingSessionsTable)
    .innerJoin(trainingPlansTable, eq(trainingSessionsTable.planId, trainingPlansTable.id))
    .where(where)
    .orderBy(desc(trainingSessionsTable.sessionDate));
  res.json(ListTrainingSessionsResponse.parse(rows));
});

router.post("/training-sessions", requirePerm(PERMISSIONS.TRAINING_CREATE), async (req, res): Promise<void> => {
  const p = CreateTrainingSessionBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [row] = await db.insert(trainingSessionsTable).values({
    ...p.data,
    sessionDate: new Date(p.data.sessionDate),
  } as any).returning();
  await audit(req, "trainingSessions", "create", row.id, null, row);
  res.status(201).json(await fetchSession(row.id));
});

router.get("/training-sessions/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const session = await fetchSession(id);
  if (!session) { res.status(404).json({ error: "Not found" }); return; }
  const attendance = await db
    .select({
      employeeId: attendanceTable.employeeId,
      employeeName: employeesTable.fullName,
      present: attendanceTable.present,
    })
    .from(attendanceTable)
    .innerJoin(employeesTable, eq(attendanceTable.employeeId, employeesTable.id))
    .where(eq(attendanceTable.sessionId, id));
  res.json(GetTrainingSessionResponse.parse({ session, attendance }));
});

router.patch("/training-sessions/:id", requirePerm(PERMISSIONS.TRAINING_EDIT), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = UpdateTrainingSessionBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [existing] = await db.select().from(trainingSessionsTable).where(eq(trainingSessionsTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const cleaned: any = Object.fromEntries(
    Object.entries(p.data).filter(([, v]) => v !== null && v !== undefined),
  );
  if (cleaned.sessionDate) cleaned.sessionDate = new Date(cleaned.sessionDate);
  const isProtected = existing.status === "Completed";
  const reason = typeof (req.body as any)?.editReason === "string" ? (req.body as any).editReason.trim() : "";
  if (isProtected && reason.length < 5) {
    res.status(400).json({ error: "editReasonRequired", message: "An edit reason (5+ chars) is required for completed sessions." });
    return;
  }
  const [row] = await db.update(trainingSessionsTable).set(cleaned).where(eq(trainingSessionsTable.id, id)).returning();
  await audit(req, "trainingSessions", "update", id, existing, row);
  res.json(await fetchSession(id));
});

router.post("/training-sessions/:id/attendance", requirePerm(PERMISSIONS.TRAINING_EDIT), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = RecordAttendanceBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  await db.delete(attendanceTable).where(eq(attendanceTable.sessionId, id));
  if (p.data.attendance.length > 0) {
    await db.insert(attendanceTable).values(
      p.data.attendance.map((a) => ({ sessionId: id, employeeId: a.employeeId, present: a.present })),
    );
  }
  await audit(req, "trainingSessions", "attendance", id, null, p.data);
  const session = await fetchSession(id);
  const attendance = await db
    .select({
      employeeId: attendanceTable.employeeId,
      employeeName: employeesTable.fullName,
      present: attendanceTable.present,
    })
    .from(attendanceTable)
    .innerJoin(employeesTable, eq(attendanceTable.employeeId, employeesTable.id))
    .where(eq(attendanceTable.sessionId, id));
  res.json({ session, attendance });
});

async function fetchSession(id: number) {
  const [row] = await db
    .select(sessSelect)
    .from(trainingSessionsTable)
    .innerJoin(trainingPlansTable, eq(trainingSessionsTable.planId, trainingPlansTable.id))
    .where(eq(trainingSessionsTable.id, id));
  return row ?? null;
}

export default router;
