import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import {
  db,
  examsTable,
  examAttemptsTable,
  trainingPlansTable,
  employeesTable,
} from "@workspace/db";
import {
  ListExamsResponse,
  CreateExamBody,
  GetExamResponse,
  SubmitExamBody,
  ListExamAttemptsResponse,
} from "@workspace/api-zod";
import { audit } from "../lib/audit";
import { requirePerm, PERMISSIONS } from "../lib/permissions";

const router: IRouter = Router();

const examListSelect = {
  id: examsTable.id,
  title: examsTable.title,
  planId: examsTable.planId,
  planName: trainingPlansTable.name,
  durationMinutes: examsTable.durationMinutes,
  passingScore: examsTable.passingScore,
  attemptsAllowed: examsTable.attemptsAllowed,
  createdAt: examsTable.createdAt,
};

router.get("/exams", async (_req, res): Promise<void> => {
  const rows = await db
    .select(examListSelect)
    .from(examsTable)
    .innerJoin(trainingPlansTable, eq(examsTable.planId, trainingPlansTable.id))
    .orderBy(desc(examsTable.createdAt));
  res.json(ListExamsResponse.parse(rows.map((r) => ({ ...r, passingScore: Number(r.passingScore) }))));
});

router.post("/exams", requirePerm(PERMISSIONS.EXAMS_CREATE), async (req, res): Promise<void> => {
  const p = CreateExamBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const questions = p.data.questions.map((q, i) => ({ id: i + 1, ...q }));
  const [row] = await db.insert(examsTable).values({
    title: p.data.title,
    planId: p.data.planId,
    durationMinutes: p.data.durationMinutes,
    passingScore: String(p.data.passingScore),
    attemptsAllowed: p.data.attemptsAllowed,
    questions,
  }).returning();
  await audit(req, "exams", "create", row.id, null, row);
  const [enriched] = await db
    .select(examListSelect)
    .from(examsTable)
    .innerJoin(trainingPlansTable, eq(examsTable.planId, trainingPlansTable.id))
    .where(eq(examsTable.id, row.id));
  res.status(201).json({ ...enriched, passingScore: Number(enriched.passingScore) });
});

router.get("/exams/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [row] = await db
    .select({
      ...examListSelect,
      questions: examsTable.questions,
    })
    .from(examsTable)
    .innerJoin(trainingPlansTable, eq(examsTable.planId, trainingPlansTable.id))
    .where(eq(examsTable.id, id));
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  const { questions, ...exam } = row;
  res.json(GetExamResponse.parse({
    exam: { ...exam, passingScore: Number(exam.passingScore) },
    questions: (questions ?? []).map((q: any) => ({
      id: q.id,
      text: q.text,
      kind: q.kind,
      options: q.options,
      correctIndex: q.correctIndex,
    })),
  }));
});

// PATCH /exams/:id — edit exam metadata and/or questions. Edits do NOT touch
// existing exam_attempts (historical scores are preserved).
router.patch("/exams/:id", requirePerm(PERMISSIONS.EXAMS_EDIT), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [existing] = await db.select().from(examsTable).where(eq(examsTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  // Once an exam has any recorded attempts it is "live" — require a documented reason.
  const hasAttempts = await db.select({ id: examAttemptsTable.id }).from(examAttemptsTable).where(eq(examAttemptsTable.examId, id)).limit(1);
  const reason = typeof (req.body as any)?.editReason === "string" ? (req.body as any).editReason.trim() : "";
  if (hasAttempts.length > 0 && reason.length < 5) {
    res.status(400).json({ error: "editReasonRequired", message: "An edit reason (5+ chars) is required for exams that have attempts." });
    return;
  }
  const ALLOWED = ["title", "durationMinutes", "passingScore", "attemptsAllowed", "questions"] as const;
  const update: Record<string, any> = {};
  for (const k of ALLOWED) {
    if (k in (req.body ?? {})) {
      let v = (req.body as any)[k];
      if (k === "passingScore" && typeof v === "number") v = String(v);
      if (k === "questions" && Array.isArray(v)) {
        v = v.map((q: any, i: number) => ({ id: q.id ?? i + 1, ...q }));
      }
      update[k] = v;
    }
  }
  if (Object.keys(update).length === 0) { res.status(400).json({ error: "No editable fields provided" }); return; }
  const [row] = await db.update(examsTable).set(update).where(eq(examsTable.id, id)).returning();
  await audit(req, "exams", "update", id, existing, row);
  res.json({ ...row, passingScore: Number(row.passingScore) });
});

router.delete("/exams/:id", requirePerm(PERMISSIONS.EXAMS_EDIT), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [existing] = await db.select().from(examsTable).where(eq(examsTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  // Block deletion if there are recorded attempts — preserve historical results.
  const attempts = await db.select({ id: examAttemptsTable.id }).from(examAttemptsTable).where(eq(examAttemptsTable.examId, id)).limit(1);
  if (attempts.length > 0) {
    res.status(409).json({ error: "Exam has attempts; cannot delete. Edit or unlink instead." });
    return;
  }
  await db.delete(examsTable).where(eq(examsTable.id, id));
  await audit(req, "exams", "delete", id, existing, null);
  res.status(204).end();
});

router.post("/exams/:id/submit", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = SubmitExamBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [exam] = await db.select().from(examsTable).where(eq(examsTable.id, id));
  if (!exam) { res.status(404).json({ error: "Exam not found" }); return; }
  const questions = exam.questions ?? [];
  const total = questions.length || 1;
  let correct = 0;
  for (const ans of p.data.answers) {
    const q = questions.find((x: any) => x.id === ans.questionId);
    if (q && q.correctIndex === ans.selectedIndex) correct++;
  }
  const score = Math.round((correct / total) * 100);
  const passingScore = Number(exam.passingScore);
  const passed = score >= passingScore;
  const startedAt = new Date();
  const finishedAt = new Date();
  const [attempt] = await db.insert(examAttemptsTable).values({
    examId: id,
    employeeId: p.data.employeeId,
    score: String(score),
    passed,
    answers: p.data.answers,
    startedAt,
    finishedAt,
  }).returning();
  const [emp] = await db.select({ name: employeesTable.fullName }).from(employeesTable).where(eq(employeesTable.id, p.data.employeeId));
  await audit(req, "exams", "submit", attempt.id, null, { score, passed });
  res.json({
    id: attempt.id,
    examId: id,
    examTitle: exam.title,
    employeeId: p.data.employeeId,
    employeeName: emp?.name ?? "",
    score,
    passed,
    startedAt: attempt.startedAt,
    finishedAt: attempt.finishedAt,
  });
});

router.get("/exam-attempts", async (req, res): Promise<void> => {
  const employeeId = req.query.employeeId ? Number(req.query.employeeId) : undefined;
  const examId = req.query.examId ? Number(req.query.examId) : undefined;
  const where = and(
    employeeId ? eq(examAttemptsTable.employeeId, employeeId) : undefined,
    examId ? eq(examAttemptsTable.examId, examId) : undefined,
  );
  const rows = await db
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
    .where(where)
    .orderBy(desc(examAttemptsTable.finishedAt));
  res.json(ListExamAttemptsResponse.parse(rows.map((r) => ({ ...r, score: Number(r.score) }))));
});

export default router;
