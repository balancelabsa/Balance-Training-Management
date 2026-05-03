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

router.post("/exams", async (req, res): Promise<void> => {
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
