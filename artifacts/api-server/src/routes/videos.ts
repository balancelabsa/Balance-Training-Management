import { Router, type IRouter } from "express";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import {
  db,
  trainingVideosTable,
  videoAssignmentsTable,
  examsTable,
  examAttemptsTable,
  employeesTable,
  departmentsTable,
  branchesTable,
  trainingPlansTable,
  certificatesTable,
  notificationsTable,
  usersTable,
} from "@workspace/db";
import {
  ListTrainingVideosResponse,
  CreateTrainingVideoBody,
  UpdateTrainingVideoBody,
  GetTrainingVideoResponse,
  AssignTrainingVideoBody,
  ListMyVideoAssignmentsResponse,
  ListVideoComplianceResponse,
  GetVideoDashboardStatsResponse,
  SubmitVideoAssignmentExamBody,
  ExtendVideoAssignmentDueBody,
  StartVideoAssignmentExamResponse,
} from "@workspace/api-zod";
import { audit } from "../lib/audit";
import { requireRole } from "../middlewares/auth";
import { requirePerm, PERMISSIONS } from "../lib/permissions";
import crypto from "node:crypto";

const router: IRouter = Router();

const ADMIN_ROLES = ["Super Admin", "Quality Manager", "Trainer"];

function extractDriveFileId(url: string): string | null {
  if (!url) return null;
  const m1 = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (m1) return m1[1];
  const m2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m2) return m2[1];
  const m3 = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (m3) return m3[1];
  return null;
}
function buildEmbedUrl(url: string): string | null {
  if (!url) return null;
  const id = extractDriveFileId(url);
  if (id) return `https://drive.google.com/file/d/${id}/preview`;
  // YouTube fallback
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/))([a-zA-Z0-9_-]{6,})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  // Vimeo fallback
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}
function toDateStr(d: Date | string): string {
  return typeof d === "string" ? d : d.toISOString().slice(0, 10);
}

function enrichVideo(v: any, extras: Record<string, unknown> = {}) {
  return {
    ...v,
    embedUrl: buildEmbedUrl(v.googleDriveUrl),
    ...extras,
  };
}

const videoListSelect = {
  id: trainingVideosTable.id,
  titleEn: trainingVideosTable.titleEn,
  titleAr: trainingVideosTable.titleAr,
  description: trainingVideosTable.description,
  googleDriveUrl: trainingVideosTable.googleDriveUrl,
  driveFileId: trainingVideosTable.driveFileId,
  departmentId: trainingVideosTable.departmentId,
  departmentName: departmentsTable.name,
  jobTitleIds: trainingVideosTable.jobTitleIds,
  isMandatory: trainingVideosTable.isMandatory,
  durationMinutes: trainingVideosTable.durationMinutes,
  startDate: trainingVideosTable.startDate,
  dueDate: trainingVideosTable.dueDate,
  status: trainingVideosTable.status,
  attachments: trainingVideosTable.attachments,
  planId: trainingVideosTable.planId,
  planName: trainingPlansTable.name,
  createdBy: trainingVideosTable.createdBy,
  createdAt: trainingVideosTable.createdAt,
};

router.get("/training-videos", async (req, res): Promise<void> => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const departmentId = req.query.departmentId ? Number(req.query.departmentId) : undefined;
  const where = and(
    status ? eq(trainingVideosTable.status, status) : undefined,
    departmentId ? eq(trainingVideosTable.departmentId, departmentId) : undefined,
  );
  const rows = await db
    .select(videoListSelect)
    .from(trainingVideosTable)
    .leftJoin(departmentsTable, eq(trainingVideosTable.departmentId, departmentsTable.id))
    .leftJoin(trainingPlansTable, eq(trainingVideosTable.planId, trainingPlansTable.id))
    .where(where)
    .orderBy(desc(trainingVideosTable.createdAt));

  // Linked exam + assigned counts
  const examRows = await db.select({ id: examsTable.id, title: examsTable.title, videoId: examsTable.videoId }).from(examsTable);
  const examByVideo = new Map(examRows.filter((e) => e.videoId != null).map((e) => [e.videoId as number, e]));
  const counts = await db
    .select({ videoId: videoAssignmentsTable.videoId, count: sql<number>`count(*)::int` })
    .from(videoAssignmentsTable)
    .groupBy(videoAssignmentsTable.videoId);
  const countByVideo = new Map(counts.map((c) => [c.videoId, Number(c.count)]));

  const enriched = rows.map((r) => {
    const linkedExam = examByVideo.get(r.id);
    return enrichVideo(r, {
      examId: linkedExam?.id ?? null,
      examTitle: linkedExam?.title ?? null,
      assignedCount: countByVideo.get(r.id) ?? 0,
    });
  });
  res.json(ListTrainingVideosResponse.parse(enriched));
});

router.post("/training-videos", requirePerm(PERMISSIONS.TRAINING_CREATE), async (req, res): Promise<void> => {
  const p = CreateTrainingVideoBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const data: any = { ...p.data };
  data.driveFileId = extractDriveFileId(p.data.googleDriveUrl);
  data.createdBy = req.user?.id ?? null;
  if (!data.jobTitleIds) data.jobTitleIds = [];
  if (!data.attachments) data.attachments = [];
  const [row] = await db.insert(trainingVideosTable).values(data).returning();
  await audit(req, "videos", "create", row.id, null, row);
  const detail = await fetchVideo(row.id);
  res.status(201).json(detail?.video);
});

router.get("/training-videos/dashboard-stats", async (_req, res): Promise<void> => {
  const [{ pubCount }] = await db
    .select({ pubCount: sql<number>`count(*)::int` })
    .from(trainingVideosTable)
    .where(eq(trainingVideosTable.status, "Published"));
  const assignments = await db.select().from(videoAssignmentsTable);
  const today = new Date().toISOString().slice(0, 10);
  const assigned = assignments.length;
  const notStarted = assignments.filter((a) => a.viewStatus === "NotStarted").length;
  const openedNoExam = assignments.filter((a) => a.viewStatus !== "NotStarted" && a.examStatus === "NotAttempted").length;
  const examsRemaining = assignments.filter((a) => a.examStatus !== "Passed").length;
  const overdue = assignments.filter((a) => a.dueDate < today && a.finalStatus !== "Completed").length;
  const passed = assignments.filter((a) => a.finalStatus === "Completed").length;
  const failed = assignments.filter((a) => a.examStatus === "Failed" && a.finalStatus !== "Completed").length;
  const passRate = assigned ? Math.round((passed / assigned) * 100) : 0;
  const failRate = assigned ? Math.round((failed / assigned) * 100) : 0;

  // Top delayed department
  const deptDelay = new Map<string, number>();
  const empRows = await db.select({ id: employeesTable.id, dept: departmentsTable.name }).from(employeesTable).leftJoin(departmentsTable, eq(employeesTable.departmentId, departmentsTable.id));
  const empToDept = new Map(empRows.map((e) => [e.id, e.dept ?? "—"]));
  for (const a of assignments) {
    if (a.dueDate < today && a.finalStatus !== "Completed") {
      const d = empToDept.get(a.employeeId) ?? "—";
      deptDelay.set(d, (deptDelay.get(d) ?? 0) + 1);
    }
  }
  const topDelayedDepartment = [...deptDelay.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  // Most ignored video (highest notStarted count)
  const ignoredByVideo = new Map<number, number>();
  for (const a of assignments) {
    if (a.viewStatus === "NotStarted") ignoredByVideo.set(a.videoId, (ignoredByVideo.get(a.videoId) ?? 0) + 1);
  }
  let mostIgnoredVideo: string | null = null;
  const ignoredEntries = [...ignoredByVideo.entries()].sort((a, b) => b[1] - a[1]);
  if (ignoredEntries[0]) {
    const [vid] = ignoredEntries[0];
    const [v] = await db.select({ titleEn: trainingVideosTable.titleEn }).from(trainingVideosTable).where(eq(trainingVideosTable.id, vid));
    mostIgnoredVideo = v?.titleEn ?? null;
  }

  res.json(GetVideoDashboardStatsResponse.parse({
    publishedVideos: Number(pubCount),
    assigned, notStarted, openedNoExam, examsRemaining, overdue,
    passRate, failRate, topDelayedDepartment, mostIgnoredVideo,
  }));
});

router.get("/training-videos/compliance", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const { departmentId, branchId, employeeId, videoId, status, filter } = req.query;
  const where = and(
    employeeId ? eq(videoAssignmentsTable.employeeId, Number(employeeId)) : undefined,
    videoId ? eq(videoAssignmentsTable.videoId, Number(videoId)) : undefined,
    departmentId ? eq(employeesTable.departmentId, Number(departmentId)) : undefined,
    branchId ? eq(employeesTable.branchId, Number(branchId)) : undefined,
    status ? eq(videoAssignmentsTable.finalStatus, String(status)) : undefined,
  );
  const rows = await fetchAssignments(where);
  const today = new Date().toISOString().slice(0, 10);
  let filtered = rows;
  switch (filter) {
    case "notStarted": filtered = rows.filter((r) => r.viewStatus === "NotStarted"); break;
    case "openedNoExam": filtered = rows.filter((r) => r.viewStatus !== "NotStarted" && r.examStatus === "NotAttempted"); break;
    case "failed": filtered = rows.filter((r) => r.examStatus === "Failed" && r.finalStatus !== "Completed"); break;
    case "passed": filtered = rows.filter((r) => r.finalStatus === "Completed"); break;
    case "overdue": filtered = rows.filter((r) => r.dueDate < today && r.finalStatus !== "Completed"); break;
    case "examsRemaining": filtered = rows.filter((r) => r.examStatus !== "Passed"); break;
  }
  res.json(ListVideoComplianceResponse.parse(filtered));
});

router.get("/training-videos/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const detail = await fetchVideo(id);
  if (!detail) { res.status(404).json({ error: "Not found" }); return; }
  res.json(GetTrainingVideoResponse.parse(detail));
});

router.patch("/training-videos/:id", requirePerm(PERMISSIONS.TRAINING_EDIT), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = UpdateTrainingVideoBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const cleaned: any = Object.fromEntries(Object.entries(p.data).filter(([, v]) => v !== null && v !== undefined));
  if (cleaned.googleDriveUrl) cleaned.driveFileId = extractDriveFileId(cleaned.googleDriveUrl);
  const [row] = await db.update(trainingVideosTable).set(cleaned).where(eq(trainingVideosTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  await audit(req, "videos", "update", id, null, row);
  const detail = await fetchVideo(id);
  res.json(detail?.video);
});

router.delete("/training-videos/:id", requirePerm(PERMISSIONS.TRAINING_DELETE), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  await db.delete(videoAssignmentsTable).where(eq(videoAssignmentsTable.videoId, id));
  await db.delete(trainingVideosTable).where(eq(trainingVideosTable.id, id));
  await audit(req, "videos", "delete", id);
  res.status(204).end();
});

router.post("/training-videos/:id/assign", requirePerm(PERMISSIONS.TRAINING_ASSIGN), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = AssignTrainingVideoBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [video] = await db.select().from(trainingVideosTable).where(eq(trainingVideosTable.id, id));
  if (!video) { res.status(404).json({ error: "Video not found" }); return; }
  const dueDate = (p.data.dueDate ? toDateStr(p.data.dueDate) : video.dueDate) as string;
  const examId = p.data.examId ?? null;
  const maxAttempts = p.data.maxAttempts ?? 3;

  // Avoid duplicate active assignments
  const existing = await db.select().from(videoAssignmentsTable).where(eq(videoAssignmentsTable.videoId, id));
  const existingIds = new Set(existing.map((e) => e.employeeId));
  const newRows = p.data.employeeIds.filter((eid) => !existingIds.has(eid)).map((eid) => ({
    videoId: id,
    employeeId: eid,
    examId,
    dueDate,
    maxAttempts,
  }));
  let created: any[] = [];
  if (newRows.length > 0) {
    created = await db.insert(videoAssignmentsTable).values(newRows).returning();
    // notifications
    await db.insert(notificationsTable).values(newRows.map((r) => ({
      kind: "video_assigned",
      title: "New video training assigned",
      body: `You have been assigned: ${video.titleEn}`,
      read: false,
      targetUserId: null,
      link: "/my-videos",
    } as any)));
  }
  await audit(req, "videos", "assign", id, null, { employeeIds: p.data.employeeIds, created: created.length });
  const all = await fetchAssignments(eq(videoAssignmentsTable.videoId, id));
  res.json(all);
});

router.get("/video-assignments/me", async (req, res): Promise<void> => {
  const empId = req.user?.employeeId;
  if (!empId) { res.json([]); return; }
  const rows = await fetchAssignments(eq(videoAssignmentsTable.employeeId, empId));
  res.json(ListMyVideoAssignmentsResponse.parse(rows));
});

router.post("/video-assignments/:id/open", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [a] = await db.select().from(videoAssignmentsTable).where(eq(videoAssignmentsTable.id, id));
  if (!a) { res.status(404).json({ error: "Not found" }); return; }
  if (a.employeeId !== req.user?.employeeId) { res.status(403).json({ error: "Forbidden" }); return; }
  const now = new Date();
  const newViewStatus = a.viewStatus === "Completed" ? "Completed" : a.viewStatus === "NotStarted" ? "Opened" : "InProgress";
  const newFinalStatus = a.finalStatus === "Pending" ? "VideoOpened" : a.finalStatus;
  await db.update(videoAssignmentsTable).set({
    viewStatus: newViewStatus,
    openCount: a.openCount + 1,
    firstOpenedAt: a.firstOpenedAt ?? now,
    lastOpenedAt: now,
    finalStatus: newFinalStatus,
  }).where(eq(videoAssignmentsTable.id, id));
  await audit(req, "videos", "open", id, null, { openCount: a.openCount + 1 });
  const [out] = await fetchAssignments(eq(videoAssignmentsTable.id, id));
  res.json(out);
});

router.post("/video-assignments/:id/start-exam", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [a] = await db.select().from(videoAssignmentsTable).where(eq(videoAssignmentsTable.id, id));
  if (!a) { res.status(404).json({ error: "Not found" }); return; }
  if (a.employeeId !== req.user?.employeeId) { res.status(403).json({ error: "Forbidden" }); return; }
  if (a.viewStatus === "NotStarted") { res.status(403).json({ error: "Open the video first" }); return; }
  if (!a.examId) { res.status(400).json({ error: "No exam linked to this assignment" }); return; }
  const [exam] = await db.select().from(examsTable).where(eq(examsTable.id, a.examId));
  if (!exam) { res.status(404).json({ error: "Exam not found" }); return; }
  if (a.attemptsUsed >= a.maxAttempts && a.examStatus !== "Passed") {
    res.status(403).json({ error: "No attempts remaining" }); return;
  }
  await db.update(videoAssignmentsTable).set({
    examStatus: a.examStatus === "Passed" ? "Passed" : "InProgress",
    finalStatus: a.finalStatus === "Completed" ? "Completed" : "ExamPending",
  }).where(eq(videoAssignmentsTable.id, id));
  await audit(req, "videos", "start-exam", id);
  res.json(StartVideoAssignmentExamResponse.parse({
    exam: {
      id: exam.id,
      title: exam.title,
      planId: exam.planId,
      planName: "",
      durationMinutes: exam.durationMinutes,
      passingScore: Number(exam.passingScore),
      attemptsAllowed: exam.attemptsAllowed,
      createdAt: exam.createdAt,
    },
    questions: (exam.questions ?? []).map((q: any) => ({
      id: q.id, text: q.text, kind: q.kind, options: q.options,
    })),
  }));
});

router.post("/video-assignments/:id/submit-exam", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = SubmitVideoAssignmentExamBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [a] = await db.select().from(videoAssignmentsTable).where(eq(videoAssignmentsTable.id, id));
  if (!a) { res.status(404).json({ error: "Not found" }); return; }
  if (a.employeeId !== req.user?.employeeId) { res.status(403).json({ error: "Forbidden" }); return; }
  if (!a.examId) { res.status(400).json({ error: "No exam linked" }); return; }
  if (a.viewStatus === "NotStarted") { res.status(403).json({ error: "Open the video first" }); return; }
  const [exam] = await db.select().from(examsTable).where(eq(examsTable.id, a.examId));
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
  const now = new Date();

  await db.insert(examAttemptsTable).values({
    examId: exam.id,
    employeeId: a.employeeId,
    score: String(score),
    passed,
    answers: p.data.answers,
    startedAt: now, finishedAt: now,
  });

  const attemptsUsed = a.attemptsUsed + 1;
  const examStatus = passed ? "Passed" : (attemptsUsed >= a.maxAttempts ? "Failed" : "Failed");
  const finalStatus = passed
    ? "Completed"
    : (attemptsUsed >= a.maxAttempts ? "Failed" : "Failed");
  const completedAt = passed ? now : null;

  await db.update(videoAssignmentsTable).set({
    attemptsUsed,
    lastScore: String(score),
    examStatus,
    finalStatus,
    completedAt,
  }).where(eq(videoAssignmentsTable.id, id));

  // Auto-close linked corrective trigger when its retraining assignment passes,
  // BUT only if the trigger is still Open (don't overwrite a manual close).
  if (passed && a.correctiveTriggerId) {
    const { correctiveTriggersTable } = await import("@workspace/db");
    const updated = await db.update(correctiveTriggersTable).set({
      executionStatus: "Closed",
      retrainingResult: "Passed",
      closedAt: now,
      closeReason: "Auto-closed: corrective retraining completed",
    }).where(and(
      eq(correctiveTriggersTable.id, a.correctiveTriggerId),
      eq(correctiveTriggersTable.executionStatus, "Open"),
    )).returning({ id: correctiveTriggersTable.id });
    if (updated.length) {
      await audit(req, "corrective", "auto-close", a.correctiveTriggerId, null, { score, assignmentId: id });
    }
  }

  // Auto-issue certificate if linked plan issues certificates
  if (passed) {
    const [video] = await db.select().from(trainingVideosTable).where(eq(trainingVideosTable.id, a.videoId));
    if (video?.planId) {
      const [plan] = await db.select().from(trainingPlansTable).where(eq(trainingPlansTable.id, video.planId));
      if (plan?.issuesCertificate) {
        const expiresAt = plan.validityMonths
          ? new Date(now.getFullYear(), now.getMonth() + plan.validityMonths, now.getDate())
          : null;
        await db.insert(certificatesTable).values({
          certificateNumber: `BL-CERT-${Date.now().toString(36).toUpperCase()}-V${a.videoId}-${a.employeeId}`,
          employeeId: a.employeeId,
          planId: plan.id,
          trainerName: null,
          approvedBy: null,
          issuedBy: req.user?.fullName ?? "System",
          qrToken: crypto.randomBytes(16).toString("hex"),
          issuedAt: now,
          expiresAt,
        } as any);
      }
    }
    await db.insert(notificationsTable).values({
      kind: "video_passed",
      title: "Training passed",
      body: `Congratulations — you passed: ${exam.title} (${score}%)`,
      read: false,
      link: "/my-videos",
    });
  } else {
    await db.insert(notificationsTable).values({
      kind: "video_failed",
      title: "Exam failed",
      body: `You scored ${score}%. ${attemptsUsed < a.maxAttempts ? "Please retake the exam." : "No attempts remaining."}`,
      read: false,
      link: "/my-videos",
    });
  }

  await audit(req, "videos", passed ? "exam-pass" : "exam-fail", id, null, { score, passed, attemptsUsed });
  const [out] = await fetchAssignments(eq(videoAssignmentsTable.id, id));
  res.json(out);
});

router.post("/video-assignments/:id/remind", requirePerm(PERMISSIONS.TRAINING_ASSIGN), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [a] = await db.select().from(videoAssignmentsTable).where(eq(videoAssignmentsTable.id, id));
  if (!a) { res.status(404).json({ error: "Not found" }); return; }
  const [video] = await db.select().from(trainingVideosTable).where(eq(trainingVideosTable.id, a.videoId));
  const [user] = await db.select().from(usersTable).where(eq(usersTable.employeeId, a.employeeId));
  await db.insert(notificationsTable).values({
    kind: "video_reminder",
    title: "Training reminder",
    body: `Reminder: complete the training "${video?.titleEn ?? "video"}" by ${a.dueDate}`,
    read: false,
    targetUserId: user?.id ?? null,
    link: "/my-videos",
  });
  await audit(req, "videos", "remind", id);
  const [out] = await fetchAssignments(eq(videoAssignmentsTable.id, id));
  res.json(out);
});

router.post("/video-assignments/:id/extend-due", requirePerm(PERMISSIONS.TRAINING_EDIT), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = ExtendVideoAssignmentDueBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const newDue = toDateStr(p.data.dueDate);
  await db.update(videoAssignmentsTable).set({ dueDate: newDue }).where(eq(videoAssignmentsTable.id, id));
  await audit(req, "videos", "extend-due", id, null, { dueDate: newDue });
  const [out] = await fetchAssignments(eq(videoAssignmentsTable.id, id));
  res.json(out);
});

router.post("/video-assignments/:id/reassign", requirePerm(PERMISSIONS.TRAINING_ASSIGN), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  await db.update(videoAssignmentsTable).set({
    viewStatus: "NotStarted",
    openCount: 0,
    firstOpenedAt: null,
    lastOpenedAt: null,
    examStatus: "NotAttempted",
    attemptsUsed: 0,
    lastScore: null,
    finalStatus: "Pending",
    completedAt: null,
    assignedAt: new Date(),
  }).where(eq(videoAssignmentsTable.id, id));
  await audit(req, "videos", "reassign", id);
  const [out] = await fetchAssignments(eq(videoAssignmentsTable.id, id));
  res.json(out);
});

async function fetchVideo(id: number) {
  const [v] = await db
    .select(videoListSelect)
    .from(trainingVideosTable)
    .leftJoin(departmentsTable, eq(trainingVideosTable.departmentId, departmentsTable.id))
    .leftJoin(trainingPlansTable, eq(trainingVideosTable.planId, trainingPlansTable.id))
    .where(eq(trainingVideosTable.id, id));
  if (!v) return null;
  const [linkedExam] = await db.select({ id: examsTable.id, title: examsTable.title }).from(examsTable).where(eq(examsTable.videoId, id));
  const assignments = await fetchAssignments(eq(videoAssignmentsTable.videoId, id));
  return {
    video: enrichVideo(v, {
      examId: linkedExam?.id ?? null,
      examTitle: linkedExam?.title ?? null,
      assignedCount: assignments.length,
    }),
    assignments,
  };
}

async function fetchAssignments(where: any) {
  const rows = await db
    .select({
      id: videoAssignmentsTable.id,
      videoId: videoAssignmentsTable.videoId,
      videoTitleEn: trainingVideosTable.titleEn,
      videoTitleAr: trainingVideosTable.titleAr,
      googleDriveUrl: trainingVideosTable.googleDriveUrl,
      employeeId: videoAssignmentsTable.employeeId,
      employeeName: employeesTable.fullName,
      employeeNumber: employeesTable.employeeNumber,
      departmentName: departmentsTable.name,
      branchName: branchesTable.name,
      managerId: employeesTable.managerId,
      examId: videoAssignmentsTable.examId,
      examTitle: examsTable.title,
      assignedAt: videoAssignmentsTable.assignedAt,
      dueDate: videoAssignmentsTable.dueDate,
      viewStatus: videoAssignmentsTable.viewStatus,
      openCount: videoAssignmentsTable.openCount,
      firstOpenedAt: videoAssignmentsTable.firstOpenedAt,
      lastOpenedAt: videoAssignmentsTable.lastOpenedAt,
      examStatus: videoAssignmentsTable.examStatus,
      attemptsUsed: videoAssignmentsTable.attemptsUsed,
      maxAttempts: videoAssignmentsTable.maxAttempts,
      lastScore: videoAssignmentsTable.lastScore,
      finalStatus: videoAssignmentsTable.finalStatus,
      completedAt: videoAssignmentsTable.completedAt,
    })
    .from(videoAssignmentsTable)
    .innerJoin(trainingVideosTable, eq(videoAssignmentsTable.videoId, trainingVideosTable.id))
    .innerJoin(employeesTable, eq(videoAssignmentsTable.employeeId, employeesTable.id))
    .leftJoin(departmentsTable, eq(employeesTable.departmentId, departmentsTable.id))
    .leftJoin(branchesTable, eq(employeesTable.branchId, branchesTable.id))
    .leftJoin(examsTable, eq(videoAssignmentsTable.examId, examsTable.id))
    .where(where)
    .orderBy(desc(videoAssignmentsTable.assignedAt));

  // Attach manager names
  const managerIds = [...new Set(rows.map((r) => r.managerId).filter((x): x is number => x != null))];
  const managers = managerIds.length
    ? await db.select({ id: employeesTable.id, name: employeesTable.fullName }).from(employeesTable).where(inArray(employeesTable.id, managerIds))
    : [];
  const managerMap = new Map(managers.map((m) => [m.id, m.name]));

  const today = new Date().toISOString().slice(0, 10);
  return rows.map((r) => {
    const overdue = r.dueDate < today && r.finalStatus !== "Completed"
      ? Math.floor((Date.parse(today) - Date.parse(r.dueDate)) / 86400000)
      : 0;
    return {
      ...r,
      videoEmbedUrl: buildEmbedUrl(r.googleDriveUrl),
      lastScore: r.lastScore == null ? null : Number(r.lastScore),
      managerName: r.managerId != null ? managerMap.get(r.managerId) ?? null : null,
      daysOverdue: overdue,
    };
  });
}

export default router;
