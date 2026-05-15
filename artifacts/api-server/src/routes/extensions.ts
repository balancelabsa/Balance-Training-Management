import { Router, type IRouter } from "express";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  db,
  sopDocumentsTable,
  sopAcknowledgmentsTable,
  onboardingTemplatesTable,
  employeeOnboardingTable,
  authorizedTasksTable,
  employeeTaskAuthorizationsTable,
  correctiveTriggersTable,
  trainingEffectivenessTable,
  knowledgeAssetsTable,
  trainingApprovalsTable,
  employeesTable,
  trainingPlansTable,
  competenciesTable,
  certificatesTable,
  videoAssignmentsTable,
  examAttemptsTable,
  notificationsTable,
  departmentsTable,
  jobTitlesTable,
} from "@workspace/db";
import { audit } from "../lib/audit";
import { requireRole } from "../middlewares/auth";
import { canonicalRole, resolveEmployeeScopeFilter, ROLE_SYSTEM_ADMIN, ROLE_PLATFORM_OWNER } from "../lib/permissions";
import { inArray } from "drizzle-orm";

const ADMIN_ROLES = ["Super Admin", "Quality Manager", "Trainer"];
const router: IRouter = Router();

// ============ SOP DOCUMENTS ============
router.get("/sops", async (_req, res): Promise<void> => {
  const rows = await db.select().from(sopDocumentsTable).orderBy(desc(sopDocumentsTable.createdAt));
  res.json(rows);
});

router.post("/sops", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const b = req.body ?? {};
  if (!b.documentNumber || !b.titleEn || !b.titleAr) {
    res.status(400).json({ error: "documentNumber, titleEn, titleAr required" }); return;
  }
  const [row] = await db.insert(sopDocumentsTable).values({
    documentNumber: b.documentNumber, titleEn: b.titleEn, titleAr: b.titleAr,
    version: b.version ?? "1.0",
    approvedDate: b.approvedDate || null, effectiveDate: b.effectiveDate || null, nextReviewDate: b.nextReviewDate || null,
    departmentId: b.departmentId || null,
    jobTitleIds: b.jobTitleIds ?? [],
    fileUrl: b.fileUrl || null, ownerName: b.ownerName || null,
    status: b.status ?? "Active",
    signatureRequired: b.signatureRequired ?? true,
    examRequired: b.examRequired ?? false,
    retrainOnNewVersion: b.retrainOnNewVersion ?? true,
  }).returning();
  await audit(req, "sops", "create", row.id, null, row);
  res.json(row);
});

router.patch("/sops/:id", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [old] = await db.select().from(sopDocumentsTable).where(eq(sopDocumentsTable.id, id));
  if (!old) { res.status(404).json({ error: "Not found" }); return; }
  const [row] = await db.update(sopDocumentsTable).set({
    ...req.body,
    approvedDate: req.body.approvedDate || null,
    effectiveDate: req.body.effectiveDate || null,
    nextReviewDate: req.body.nextReviewDate || null,
  }).where(eq(sopDocumentsTable.id, id)).returning();
  await audit(req, "sops", "update", id, old, row);
  res.json(row);
});

router.post("/sops/:id/new-version", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [sop] = await db.select().from(sopDocumentsTable).where(eq(sopDocumentsTable.id, id));
  if (!sop) { res.status(404).json({ error: "Not found" }); return; }
  const newVersion = req.body?.version ?? incrementVersion(sop.version);
  const [updated] = await db.update(sopDocumentsTable).set({
    version: newVersion,
    fileUrl: req.body?.fileUrl ?? sop.fileUrl,
    approvedDate: req.body?.approvedDate || sop.approvedDate,
    effectiveDate: req.body?.effectiveDate || sop.effectiveDate,
  }).where(eq(sopDocumentsTable.id, id)).returning();

  // Auto-reassign if retrainOnNewVersion
  let reassignedCount = 0;
  if (sop.retrainOnNewVersion) {
    const previousAcks = await db.select().from(sopAcknowledgmentsTable)
      .where(and(eq(sopAcknowledgmentsTable.sopId, id), eq(sopAcknowledgmentsTable.status, "Signed")));
    for (const ack of previousAcks) {
      await db.insert(sopAcknowledgmentsTable).values({
        sopId: id, employeeId: ack.employeeId,
        versionAcknowledged: newVersion, signatureName: "",
        status: "Pending",
      });
      reassignedCount++;
    }
  }
  await audit(req, "sops", "new-version", id, { version: sop.version }, { version: newVersion, reassigned: reassignedCount });
  res.json({ ...updated, reassignedCount });
});

router.post("/sops/:id/assign", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const employeeIds: number[] = req.body?.employeeIds ?? [];
  const [sop] = await db.select().from(sopDocumentsTable).where(eq(sopDocumentsTable.id, id));
  if (!sop) { res.status(404).json({ error: "Not found" }); return; }
  for (const empId of employeeIds) {
    await db.insert(sopAcknowledgmentsTable).values({
      sopId: id, employeeId: empId,
      versionAcknowledged: sop.version, signatureName: "",
      status: "Pending",
    });
  }
  await audit(req, "sops", "assign", id, null, { employeeIds, count: employeeIds.length });
  res.json({ assigned: employeeIds.length });
});

router.get("/sop-acknowledgments", async (req, res): Promise<void> => {
  const { sopId, employeeId, status } = req.query;
  const where = and(
    sopId ? eq(sopAcknowledgmentsTable.sopId, Number(sopId)) : undefined,
    employeeId ? eq(sopAcknowledgmentsTable.employeeId, Number(employeeId)) : undefined,
    status ? eq(sopAcknowledgmentsTable.status, String(status)) : undefined,
  );
  const rows = await db.select().from(sopAcknowledgmentsTable).where(where).orderBy(desc(sopAcknowledgmentsTable.assignedAt));
  res.json(rows);
});

router.get("/sop-acknowledgments/me", async (req, res): Promise<void> => {
  if (!req.user?.employeeId) { res.json([]); return; }
  const rows = await db.select({
    ack: sopAcknowledgmentsTable, sop: sopDocumentsTable,
  }).from(sopAcknowledgmentsTable)
    .innerJoin(sopDocumentsTable, eq(sopAcknowledgmentsTable.sopId, sopDocumentsTable.id))
    .where(eq(sopAcknowledgmentsTable.employeeId, req.user.employeeId))
    .orderBy(desc(sopAcknowledgmentsTable.assignedAt));
  res.json(rows);
});

router.post("/sop-acknowledgments/:id/sign", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [ack] = await db.select().from(sopAcknowledgmentsTable).where(eq(sopAcknowledgmentsTable.id, id));
  if (!ack) { res.status(404).json({ error: "Not found" }); return; }
  if (ack.employeeId !== req.user?.employeeId) { res.status(403).json({ error: "Forbidden" }); return; }
  if (ack.status === "Signed") { res.status(400).json({ error: "Already signed" }); return; }
  const [updated] = await db.update(sopAcknowledgmentsTable).set({
    status: "Signed",
    signatureName: req.body?.signatureName || req.user.fullName,
    signedAt: new Date(),
    ipAddress: req.ip || null,
  }).where(eq(sopAcknowledgmentsTable.id, id)).returning();
  await audit(req, "sops", "sign", id, null, updated);
  res.json(updated);
});

function incrementVersion(v: string): string {
  const parts = v.split(".");
  const last = parseInt(parts[parts.length - 1] || "0", 10) + 1;
  parts[parts.length - 1] = String(last);
  return parts.join(".");
}

// ============ ONBOARDING ============
router.get("/onboarding-templates", async (_req, res): Promise<void> => {
  const rows = await db.select().from(onboardingTemplatesTable).orderBy(desc(onboardingTemplatesTable.createdAt));
  res.json(rows);
});

router.post("/onboarding-templates", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const b = req.body ?? {};
  const [row] = await db.insert(onboardingTemplatesTable).values({
    nameEn: b.nameEn, nameAr: b.nameAr,
    departmentId: b.departmentId || null, jobTitleId: b.jobTitleId || null,
    items: b.items ?? [], active: b.active ?? true,
  }).returning();
  await audit(req, "onboardingTemplates", "create", row.id, null, row);
  res.json(row);
});

router.patch("/onboarding-templates/:id", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [existing] = await db.select().from(onboardingTemplatesTable).where(eq(onboardingTemplatesTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const b = req.body ?? {};
  const update: Record<string, unknown> = {};
  for (const k of ["nameEn", "nameAr", "departmentId", "jobTitleId", "items", "active"] as const) {
    if (k in b) update[k] = (b as any)[k];
  }
  // Templates with at least one running onboarding are "in use" — require a reason.
  const inUse = await db.select({ id: employeeOnboardingTable.id }).from(employeeOnboardingTable).where(eq(employeeOnboardingTable.templateId, id)).limit(1);
  const reason = typeof b.editReason === "string" ? b.editReason.trim() : "";
  if (inUse.length > 0 && reason.length < 5) {
    res.status(400).json({ error: "editReasonRequired", message: "An edit reason (5+ chars) is required for templates that are in use." });
    return;
  }
  const [row] = await db.update(onboardingTemplatesTable).set(update).where(eq(onboardingTemplatesTable.id, id)).returning();
  await audit(req, "onboardingTemplates", "update", id, existing, row);
  res.json(row);
});

router.get("/employee-onboarding", async (_req, res): Promise<void> => {
  const rows = await db.select().from(employeeOnboardingTable).orderBy(desc(employeeOnboardingTable.startedAt));
  res.json(rows);
});

router.post("/employee-onboarding", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const b = req.body ?? {};
  const [tpl] = await db.select().from(onboardingTemplatesTable).where(eq(onboardingTemplatesTable.id, b.templateId));
  if (!tpl) { res.status(404).json({ error: "Template not found" }); return; }
  const itemStates = (tpl.items ?? []).map((_, i) => ({ index: i, status: "Pending", completedAt: null, notes: null }));
  const [row] = await db.insert(employeeOnboardingTable).values({
    employeeId: b.employeeId, templateId: b.templateId, status: "InProgress", itemStates,
  }).returning();
  await audit(req, "onboarding", "start", row.id, null, row);
  res.json(row);
});

router.patch("/employee-onboarding/:id/item/:index", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const idx = Number(req.params.index);
  const [row] = await db.select().from(employeeOnboardingTable).where(eq(employeeOnboardingTable.id, id));
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  const states = (row.itemStates ?? []).map((s) => s.index === idx ? {
    ...s, status: req.body?.status ?? "Completed",
    completedAt: new Date().toISOString(), notes: req.body?.notes ?? s.notes,
  } : s);
  const allDone = states.every((s) => s.status === "Completed" || s.status === "NotApplicable");
  const [updated] = await db.update(employeeOnboardingTable).set({
    itemStates: states,
    status: allDone ? "Completed" : "InProgress",
    completedAt: allDone ? new Date() : null,
  }).where(eq(employeeOnboardingTable.id, id)).returning();
  await audit(req, "onboarding", "item-update", id, null, { index: idx, status: req.body?.status });
  res.json(updated);
});

// ============ AUTHORIZED TASKS ============
router.get("/authorized-tasks", async (_req, res): Promise<void> => {
  const rows = await db.select().from(authorizedTasksTable).orderBy(desc(authorizedTasksTable.createdAt));
  res.json(rows);
});

router.post("/authorized-tasks", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const b = req.body ?? {};
  const [row] = await db.insert(authorizedTasksTable).values({
    nameEn: b.nameEn, nameAr: b.nameAr,
    departmentId: b.departmentId || null,
    jobTitleIds: b.jobTitleIds ?? [],
    riskLevel: b.riskLevel ?? "Medium",
    requiredPlanIds: b.requiredPlanIds ?? [],
    requiredCompetencyPlanIds: b.requiredCompetencyPlanIds ?? [],
    description: b.description || null,
    active: b.active ?? true,
  }).returning();
  await audit(req, "authorized-tasks", "create", row.id, null, row);
  res.json(row);
});

router.get("/employee-task-authorizations", async (req, res): Promise<void> => {
  const { employeeId, taskId } = req.query;
  const where = and(
    employeeId ? eq(employeeTaskAuthorizationsTable.employeeId, Number(employeeId)) : undefined,
    taskId ? eq(employeeTaskAuthorizationsTable.taskId, Number(taskId)) : undefined,
  );
  const rows = await db.select().from(employeeTaskAuthorizationsTable).where(where);
  res.json(rows);
});

router.post("/employee-task-authorizations", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const b = req.body ?? {};
  const [row] = await db.insert(employeeTaskAuthorizationsTable).values({
    employeeId: b.employeeId, taskId: b.taskId,
    status: b.status ?? "PendingTraining",
    authorizedAt: b.status === "Authorized" ? new Date() : null,
    authorizedBy: b.status === "Authorized" ? req.user?.fullName : null,
  }).returning();
  await audit(req, "authorized-tasks", "authorize", row.id, null, row);
  res.json(row);
});

router.post("/employee-task-authorizations/:id/suspend", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [row] = await db.update(employeeTaskAuthorizationsTable).set({
    status: "Suspended",
    suspendedAt: new Date(),
    suspendedBy: req.user?.fullName,
    suspensionReason: req.body?.reason || "No reason given",
    suspensionEndsAt: req.body?.endsAt ? new Date(req.body.endsAt) : null,
  }).where(eq(employeeTaskAuthorizationsTable.id, id)).returning();
  await audit(req, "authorized-tasks", "suspend", id, null, row);
  res.json(row);
});

router.post("/employee-task-authorizations/:id/reactivate", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [row] = await db.update(employeeTaskAuthorizationsTable).set({
    status: "Authorized",
    authorizedAt: new Date(),
    authorizedBy: req.user?.fullName,
    suspendedAt: null, suspendedBy: null, suspensionReason: null, suspensionEndsAt: null,
  }).where(eq(employeeTaskAuthorizationsTable.id, id)).returning();
  await audit(req, "authorized-tasks", "reactivate", id, null, row);
  res.json(row);
});

// ============ CORRECTIVE TRIGGERS ============

// Resolve a videoId for a given training plan: prefer the most recent published video on that plan.
async function findVideoForPlan(planId: number): Promise<{ id: number; examId: number | null } | null> {
  const { trainingVideosTable, examsTable } = await import("@workspace/db");
  const [v] = await db.select({ id: trainingVideosTable.id })
    .from(trainingVideosTable)
    .where(eq(trainingVideosTable.planId, planId))
    .orderBy(desc(trainingVideosTable.createdAt))
    .limit(1);
  if (!v) return null;
  const [ex] = await db.select({ id: examsTable.id }).from(examsTable).where(eq(examsTable.videoId, v.id)).limit(1);
  return { id: v.id, examId: ex?.id ?? null };
}

router.get("/corrective-triggers", async (req, res): Promise<void> => {
  const userId = req.user?.id;
  const role = req.user?.role ?? "";
  const empId = req.user?.employeeId;
  const canonical = canonicalRole(role);

  let where = undefined as any;
  // Employee → only own
  if (canonical !== ROLE_SYSTEM_ADMIN && role !== ROLE_PLATFORM_OWNER) {
    if (empId && (canonical === "Employee" || role === "Employee")) {
      where = eq(correctiveTriggersTable.employeeId, empId);
    } else if (userId) {
      // Department Head / Training Supervisor → scope-filter
      const f = await resolveEmployeeScopeFilter(userId, role);
      if (!f.unrestricted) {
        const orParts: any[] = [];
        if (f.departmentIds?.length) orParts.push(inArray(employeesTable.departmentId, f.departmentIds));
        if (f.branchIds?.length) orParts.push(inArray(employeesTable.branchId, f.branchIds));
        if (f.jobTitleIds?.length) orParts.push(inArray(employeesTable.jobTitleId, f.jobTitleIds));
        const allowed = await db.select({ id: employeesTable.id }).from(employeesTable)
          .where(orParts.length ? sql`${sql.join(orParts, sql` OR `)}` : sql`false`);
        const ids = allowed.map((e) => e.id);
        if (!ids.length) { res.json([]); return; }
        where = inArray(correctiveTriggersTable.employeeId, ids);
      }
    }
  }

  const rows = await db.select({
    id: correctiveTriggersTable.id,
    employeeId: correctiveTriggersTable.employeeId,
    reason: correctiveTriggersTable.reason,
    riskLevel: correctiveTriggersTable.riskLevel,
    description: correctiveTriggersTable.description,
    recommendedPlanId: correctiveTriggersTable.recommendedPlanId,
    recommendedExamId: correctiveTriggersTable.recommendedExamId,
    responsibleUserId: correctiveTriggersTable.responsibleUserId,
    dueDate: correctiveTriggersTable.dueDate,
    actionRequired: correctiveTriggersTable.actionRequired,
    executionStatus: correctiveTriggersTable.executionStatus,
    qualityNotes: correctiveTriggersTable.qualityNotes,
    retrainingResult: correctiveTriggersTable.retrainingResult,
    createdBy: correctiveTriggersTable.createdBy,
    createdAt: correctiveTriggersTable.createdAt,
    closedAt: correctiveTriggersTable.closedAt,
    closeReason: correctiveTriggersTable.closeReason,
    closedBy: correctiveTriggersTable.closedBy,
    videoAssignmentId: correctiveTriggersTable.videoAssignmentId,
    employeeName: employeesTable.fullName,
  })
    .from(correctiveTriggersTable)
    .leftJoin(employeesTable, eq(correctiveTriggersTable.employeeId, employeesTable.id))
    .where(where)
    .orderBy(desc(correctiveTriggersTable.createdAt));

  // Hydrate linked retraining assignment status
  const aIds = rows.map((r) => r.videoAssignmentId).filter((x): x is number => !!x);
  const assignments = aIds.length
    ? await db.select({
        id: videoAssignmentsTable.id,
        videoId: videoAssignmentsTable.videoId,
        examStatus: videoAssignmentsTable.examStatus,
        finalStatus: videoAssignmentsTable.finalStatus,
        viewStatus: videoAssignmentsTable.viewStatus,
        attemptsUsed: videoAssignmentsTable.attemptsUsed,
        lastScore: videoAssignmentsTable.lastScore,
        completedAt: videoAssignmentsTable.completedAt,
      }).from(videoAssignmentsTable).where(inArray(videoAssignmentsTable.id, aIds))
    : [];
  const aMap = new Map(assignments.map((a) => [a.id, a]));
  res.json(rows.map((r) => ({
    ...r,
    retrainingAssignment: r.videoAssignmentId ? aMap.get(r.videoAssignmentId) ?? null : null,
  })));
});

router.post("/corrective-triggers", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const b = req.body ?? {};
  if (!b.employeeId || !b.reason) {
    res.status(400).json({ error: "employeeId and reason required" }); return;
  }
  const [row] = await db.insert(correctiveTriggersTable).values({
    employeeId: b.employeeId,
    reason: b.reason,
    riskLevel: b.riskLevel ?? "Medium",
    description: b.description || null,
    recommendedPlanId: b.recommendedPlanId || null,
    recommendedExamId: b.recommendedExamId || null,
    responsibleUserId: b.responsibleUserId || null,
    dueDate: b.dueDate || null,
    actionRequired: b.actionRequired || null,
    executionStatus: "Open",
    createdBy: req.user?.id || null,
  }).returning();

  // === CREATE A FRESH RETRAINING ASSIGNMENT (the heart of this feature) ===
  // If the trigger references a plan, find that plan's most-recent video and assign it
  // as a NEW row (assignmentKind=Corrective) so it shows up in the employee portal as
  // a required training, completely independent of any prior completed attempt.
  let assignmentId: number | null = null;
  if (b.recommendedPlanId) {
    const v = await findVideoForPlan(Number(b.recommendedPlanId));
    if (v) {
      const due = b.dueDate ? String(b.dueDate) : new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);
      const [na] = await db.insert(videoAssignmentsTable).values({
        videoId: v.id,
        employeeId: Number(b.employeeId),
        examId: b.recommendedExamId || v.examId,
        dueDate: due,
        viewStatus: "NotStarted",
        examStatus: "NotAttempted",
        finalStatus: "Pending",
        assignmentKind: "Corrective",
        correctiveTriggerId: row.id,
      }).returning();
      assignmentId = na.id;
      await db.update(correctiveTriggersTable)
        .set({ videoAssignmentId: na.id })
        .where(eq(correctiveTriggersTable.id, row.id));
    }
  }

  // Auto-suspend authorized tasks if Critical/High and a taskId provided
  if ((b.riskLevel === "Critical" || b.riskLevel === "High") && b.suspendedTaskId) {
    await db.update(employeeTaskAuthorizationsTable).set({
      status: "Suspended", suspendedAt: new Date(),
      suspendedBy: req.user?.fullName, suspensionReason: `Corrective trigger: ${b.reason}`,
    }).where(and(
      eq(employeeTaskAuthorizationsTable.employeeId, b.employeeId),
      eq(employeeTaskAuthorizationsTable.taskId, b.suspendedTaskId),
    ));
  }
  // Notification to employee (link them to the portal videos page)
  await db.insert(notificationsTable).values({
    kind: "corrective_retraining",
    title: "Corrective retraining required",
    body: `Reason: ${b.reason}. Risk: ${b.riskLevel}. Please complete the assigned training.`,
    link: "/portal/videos",
  });
  await audit(req, "corrective", "create", row.id, null, { ...row, videoAssignmentId: assignmentId });
  res.json({ ...row, videoAssignmentId: assignmentId });
});

router.patch("/corrective-triggers/:id", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [existing] = await db.select().from(correctiveTriggersTable).where(eq(correctiveTriggersTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const closing = req.body?.executionStatus === "Closed";

  if (closing && existing.executionStatus !== "Closed") {
    // Close protection: trigger may only be closed when its linked retraining assignment
    // is Completed, OR by a System Admin / Platform Owner with a documented reason.
    let assignmentDone = false;
    if (existing.videoAssignmentId) {
      const [a] = await db.select().from(videoAssignmentsTable)
        .where(eq(videoAssignmentsTable.id, existing.videoAssignmentId));
      assignmentDone = a?.finalStatus === "Completed";
    }
    const role = req.user?.role ?? "";
    const isAdmin = canonicalRole(role) === ROLE_SYSTEM_ADMIN || role === ROLE_PLATFORM_OWNER;
    const reason = (req.body?.closeReason ?? "").toString().trim();
    if (!assignmentDone && !(isAdmin && reason.length >= 5)) {
      await audit(req, "corrective", "close-blocked", id, null, { reason: "incomplete_retraining" });
      res.status(409).json({
        error: "Cannot close: corrective retraining not completed. Admin override requires closeReason (min 5 chars).",
      });
      return;
    }
  }

  // Allowlist mutable fields — callers must not be able to spoof audit metadata
  // (closedAt, closedBy, createdAt, createdBy, employeeId) via the PATCH body.
  const ALLOWED = ["executionStatus", "closeReason", "qualityNotes", "retrainingResult",
    "actionRequired", "dueDate", "responsibleUserId", "riskLevel", "description"] as const;
  const update: Record<string, any> = {};
  for (const k of ALLOWED) if (k in (req.body ?? {})) update[k] = (req.body as any)[k];
  if (closing) {
    update.closedAt = new Date();
    update.closedBy = req.user?.id ?? null;
  }
  const [row] = await db.update(correctiveTriggersTable).set(update)
    .where(eq(correctiveTriggersTable.id, id)).returning();
  await audit(req, "corrective", closing ? "close" : "update", id, existing, row);
  res.json(row);
});

// ============ CORRECTIVE-RETRAINING REPORT ============
router.get("/reports/corrective-retraining", requireRole(...ADMIN_ROLES), async (_req, res): Promise<void> => {
  const triggers = await db.select({
    id: correctiveTriggersTable.id,
    employeeId: correctiveTriggersTable.employeeId,
    employeeName: employeesTable.fullName,
    reason: correctiveTriggersTable.reason,
    riskLevel: correctiveTriggersTable.riskLevel,
    dueDate: correctiveTriggersTable.dueDate,
    executionStatus: correctiveTriggersTable.executionStatus,
    createdAt: correctiveTriggersTable.createdAt,
    closedAt: correctiveTriggersTable.closedAt,
    videoAssignmentId: correctiveTriggersTable.videoAssignmentId,
  })
    .from(correctiveTriggersTable)
    .leftJoin(employeesTable, eq(correctiveTriggersTable.employeeId, employeesTable.id))
    .orderBy(desc(correctiveTriggersTable.createdAt));

  const aIds = triggers.map((t) => t.videoAssignmentId).filter((x): x is number => !!x);
  const assignments = aIds.length
    ? await db.select().from(videoAssignmentsTable).where(inArray(videoAssignmentsTable.id, aIds))
    : [];
  const aMap = new Map(assignments.map((a) => [a.id, a]));
  const today = new Date().toISOString().slice(0, 10);

  const enriched = triggers.map((t) => {
    const a = t.videoAssignmentId ? aMap.get(t.videoAssignmentId) : null;
    const completed = a?.finalStatus === "Completed";
    const overdue = !completed && t.dueDate ? String(t.dueDate) < today : false;
    return {
      ...t,
      retrainingCompleted: completed,
      latestScore: a?.lastScore ?? null,
      attemptsUsed: a?.attemptsUsed ?? 0,
      completedAt: a?.completedAt ?? null,
      overdue,
    };
  });

  // Per-employee aggregate
  const perEmp = new Map<number, { employeeId: number; employeeName: string | null; total: number; completed: number; open: number; overdue: number }>();
  for (const r of enriched) {
    const k = r.employeeId;
    const cur = perEmp.get(k) ?? { employeeId: k, employeeName: r.employeeName, total: 0, completed: 0, open: 0, overdue: 0 };
    cur.total += 1;
    if (r.retrainingCompleted) cur.completed += 1;
    if (r.executionStatus !== "Closed") cur.open += 1;
    if (r.overdue) cur.overdue += 1;
    perEmp.set(k, cur);
  }

  res.json({ items: enriched, byEmployee: Array.from(perEmp.values()) });
});

// ============ TRAINING EFFECTIVENESS ============
router.get("/training-effectiveness", async (_req, res): Promise<void> => {
  const rows = await db.select().from(trainingEffectivenessTable);
  res.json(rows);
});

router.post("/training-effectiveness", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const b = req.body ?? {};
  const [row] = await db.insert(trainingEffectivenessTable).values({
    planId: b.planId, employeeId: b.employeeId,
    scheduledFor: b.scheduledFor || null,
    evaluatorName: b.evaluatorName || null,
    errorsBefore: b.errorsBefore ?? null, errorsAfter: b.errorsAfter ?? null,
    nonconformities: b.nonconformities ?? null,
    sopCompliance: b.sopCompliance || null,
    supervisorNotes: b.supervisorNotes || null,
    result: b.result || null, actionPlan: b.actionPlan || null,
    status: b.status ?? "Scheduled",
    evaluatedAt: b.result ? new Date() : null,
  }).returning();
  await audit(req, "effectiveness", "create", row.id, null, row);
  res.json(row);
});

router.patch("/training-effectiveness/:id", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [row] = await db.update(trainingEffectivenessTable).set({
    ...req.body,
    evaluatedAt: req.body?.result ? new Date() : null,
    status: req.body?.result ? "Completed" : "Scheduled",
  }).where(eq(trainingEffectivenessTable.id, id)).returning();
  await audit(req, "effectiveness", "update", id, null, row);
  res.json(row);
});

// ============ KNOWLEDGE LIBRARY ============
router.get("/knowledge-assets", async (_req, res): Promise<void> => {
  const rows = await db.select().from(knowledgeAssetsTable).orderBy(desc(knowledgeAssetsTable.createdAt));
  res.json(rows);
});

router.post("/knowledge-assets", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const b = req.body ?? {};
  const [row] = await db.insert(knowledgeAssetsTable).values({
    titleEn: b.titleEn, titleAr: b.titleAr,
    assetType: b.assetType ?? "Document",
    version: b.version ?? "1.0",
    departmentId: b.departmentId || null,
    jobTitleIds: b.jobTitleIds ?? [],
    approvedDate: b.approvedDate || null,
    effectiveDate: b.effectiveDate || null,
    nextReviewDate: b.nextReviewDate || null,
    ownerName: b.ownerName || null,
    status: b.status ?? "Active",
    fileUrl: b.fileUrl || null,
    isMandatory: b.isMandatory ?? false,
    signatureRequired: b.signatureRequired ?? false,
    examRequired: b.examRequired ?? false,
    linkedPlanIds: b.linkedPlanIds ?? [],
  }).returning();
  await audit(req, "knowledgeAssets", "create", row.id, null, row);
  res.json(row);
});

router.patch("/knowledge-assets/:id", requireRole(...ADMIN_ROLES), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [existing] = await db.select().from(knowledgeAssetsTable).where(eq(knowledgeAssetsTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const b = req.body ?? {};
  const ALLOWED = [
    "titleEn", "titleAr", "assetType", "version", "departmentId", "jobTitleIds",
    "approvedDate", "effectiveDate", "nextReviewDate", "ownerName", "status",
    "fileUrl", "isMandatory", "signatureRequired", "examRequired", "linkedPlanIds",
  ] as const;
  const update: Record<string, unknown> = {};
  for (const k of ALLOWED) if (k in b) update[k] = (b as any)[k];
  // Published assets are protected — require an edit reason.
  const isProtected = existing.status === "Published" || existing.status === "Active";
  const reason = typeof b.editReason === "string" ? b.editReason.trim() : "";
  if (isProtected && reason.length < 5) {
    res.status(400).json({ error: "editReasonRequired", message: "An edit reason (5+ chars) is required for published assets." });
    return;
  }
  const [row] = await db.update(knowledgeAssetsTable).set(update).where(eq(knowledgeAssetsTable.id, id)).returning();
  await audit(req, "knowledgeAssets", "update", id, existing, row);
  res.json(row);
});

// ============ COMPETENCY MATRIX ============
router.get("/competency-matrix", async (_req, res): Promise<void> => {
  const employees = await db.select().from(employeesTable);
  const plans = await db.select().from(trainingPlansTable);
  const competencies = await db.select().from(competenciesTable);
  const certificates = await db.select().from(certificatesTable);
  const today = new Date();

  // Build skill columns from active plans
  const skills = plans.filter((p) => p.status === "Active").map((p) => ({
    id: p.id, en: p.name, ar: p.nameAr, departmentId: p.departmentId, riskLevel: p.riskLevel,
    requiresCompetency: p.requiresCompetency,
  }));

  const cells = employees.map((e) => {
    const row: Record<string, unknown> = {
      employeeId: e.id, employeeName: e.fullName, employeeNameAr: e.fullNameAr,
      employeeNumber: e.employeeNumber, departmentId: e.departmentId, jobTitleId: e.jobTitleId,
      branchId: e.branchId, skills: {} as Record<number, { status: string; expiresAt?: string | null }>,
    };
    for (const s of skills) {
      const targetable = !s.departmentId || s.departmentId === e.departmentId;
      if (!targetable) {
        (row.skills as any)[s.id] = { status: "NotRequired" };
        continue;
      }
      const cert = certificates.find((c) => c.employeeId === e.id && c.planId === s.id);
      const comp = competencies.filter((c) => c.employeeId === e.id && c.planId === s.id).pop();
      const expiresAt = cert?.expiresAt;
      let status = "PendingTraining";
      if (cert) {
        if (expiresAt && new Date(expiresAt) < today) status = "Expired";
        else if (expiresAt && (new Date(expiresAt).getTime() - today.getTime()) < 60 * 86400000) status = "ExpiringSoon";
        else status = "Completed";
      } else if (comp) {
        if (comp.overallResult === "Competent" && comp.status === "Approved") status = "Completed";
        else if (comp.overallResult === "Not Competent") status = "Failed";
        else if (comp.status === "Pending") status = "PendingApproval";
        else status = "PendingAssessment";
      }
      (row.skills as any)[s.id] = { status, expiresAt: expiresAt ?? null };
    }
    return row;
  });

  res.json({ skills, employees: cells });
});

// ============ TRAINING GAP ANALYSIS ============
router.get("/gap-analysis", async (_req, res): Promise<void> => {
  const employees = await db.select().from(employeesTable);
  const plans = await db.select().from(trainingPlansTable);
  const competencies = await db.select().from(competenciesTable);
  const assignments = await db.select().from(videoAssignmentsTable);
  const attempts = await db.select().from(examAttemptsTable);
  const today = new Date();

  type Gap = {
    id: string; kind: string; employeeId: number | null;
    employeeName: string; employeeNameAr: string;
    planId: number | null; planName: string; planNameAr: string;
    riskLevel: "Critical" | "High" | "Medium" | "Low";
    detail: string; detailKey: string; detailParams?: Record<string, any>;
    recommendation: string; recommendationKey: string;
  };
  const gaps: Gap[] = [];

  const empById = new Map(employees.map((e) => [e.id, e]));
  const planById = new Map(plans.map((p) => [p.id, p]));
  const empName = (e: any) => e?.fullName ?? "?";
  const empNameAr = (e: any) => e?.fullNameAr ?? e?.fullName ?? "?";

  // 1. Video assignments not started or overdue
  for (const a of assignments) {
    const e = empById.get(a.employeeId);
    const due = a.dueDate ? new Date(a.dueDate) : null;
    const overdue = due && due < today;
    if (a.viewStatus === "NotStarted" && overdue) {
      const days = Math.ceil((today.getTime() - due!.getTime()) / 86400000);
      gaps.push({
        id: `vna-${a.id}`, kind: "VideoNotStartedOverdue",
        employeeId: a.employeeId, employeeName: empName(e), employeeNameAr: empNameAr(e),
        planId: null, planName: "Video assignment", planNameAr: "تكليف فيديو",
        riskLevel: "High",
        detail: `Video not started; ${days} days overdue`,
        detailKey: "videoNotStartedOverdue", detailParams: { days },
        recommendation: "Send reminder + escalate to supervisor", recommendationKey: "reminderEscalate",
      });
    } else if (a.viewStatus === "NotStarted") {
      gaps.push({
        id: `vns-${a.id}`, kind: "VideoNotStarted",
        employeeId: a.employeeId, employeeName: empName(e), employeeNameAr: empNameAr(e),
        planId: null, planName: "Video assignment", planNameAr: "تكليف فيديو",
        riskLevel: "Low",
        detail: "Video assigned but not opened", detailKey: "videoNotStarted",
        recommendation: "Send reminder", recommendationKey: "reminder",
      });
    }
    if (a.viewStatus !== "NotStarted" && a.examStatus === "NotAttempted" && a.examId) {
      gaps.push({
        id: `vne-${a.id}`, kind: "VideoNoExam",
        employeeId: a.employeeId, employeeName: empName(e), employeeNameAr: empNameAr(e),
        planId: null, planName: "Video assignment", planNameAr: "تكليف فيديو",
        riskLevel: overdue ? "High" : "Medium",
        detail: "Watched video but did not take exam", detailKey: "videoNoExam",
        recommendation: "Send exam reminder", recommendationKey: "examReminder",
      });
    }
    if (a.examStatus === "Failed" && a.attemptsUsed >= a.maxAttempts) {
      gaps.push({
        id: `vex-${a.id}`, kind: "ExamAttemptsExhausted",
        employeeId: a.employeeId, employeeName: empName(e), employeeNameAr: empNameAr(e),
        planId: null, planName: "Video assignment", planNameAr: "تكليف فيديو",
        riskLevel: "Critical",
        detail: `Failed ${a.attemptsUsed} attempts`, detailKey: "examFailed", detailParams: { attempts: a.attemptsUsed },
        recommendation: "Reset attempts after retraining; consider task suspension", recommendationKey: "resetAttempts",
      });
    }
  }

  // 2. Competencies expired or expiring
  for (const c of competencies) {
    const e = empById.get(c.employeeId);
    const p = planById.get(c.planId);
    if (!c.nextAssessmentDate) continue;
    const next = new Date(c.nextAssessmentDate);
    const daysUntil = Math.ceil((next.getTime() - today.getTime()) / 86400000);
    if (daysUntil < 0) {
      gaps.push({
        id: `cex-${c.id}`, kind: "CompetencyExpired",
        employeeId: c.employeeId, employeeName: empName(e), employeeNameAr: empNameAr(e),
        planId: c.planId, planName: p?.name ?? "?", planNameAr: p?.nameAr ?? p?.name ?? "?",
        riskLevel: "Critical",
        detail: `Competency expired ${-daysUntil} days ago`, detailKey: "competencyExpired", detailParams: { days: -daysUntil },
        recommendation: "Schedule reassessment immediately; suspend related tasks", recommendationKey: "scheduleReassessmentNow",
      });
    } else if (daysUntil <= 30) {
      gaps.push({
        id: `cexp-${c.id}`, kind: "CompetencyExpiring30",
        employeeId: c.employeeId, employeeName: empName(e), employeeNameAr: empNameAr(e),
        planId: c.planId, planName: p?.name ?? "?", planNameAr: p?.nameAr ?? p?.name ?? "?",
        riskLevel: "High",
        detail: `Competency expires in ${daysUntil} days`, detailKey: "competencyExpiring", detailParams: { days: daysUntil },
        recommendation: "Schedule reassessment within 30 days", recommendationKey: "scheduleReassessment30",
      });
    } else if (daysUntil <= 60) {
      gaps.push({
        id: `cexp-${c.id}`, kind: "CompetencyExpiring60",
        employeeId: c.employeeId, employeeName: empName(e), employeeNameAr: empNameAr(e),
        planId: c.planId, planName: p?.name ?? "?", planNameAr: p?.nameAr ?? p?.name ?? "?",
        riskLevel: "Medium",
        detail: `Competency expires in ${daysUntil} days`, detailKey: "competencyExpiring", detailParams: { days: daysUntil },
        recommendation: "Plan reassessment", recommendationKey: "planReassessment",
      });
    }
    if (c.status === "Pending") {
      gaps.push({
        id: `capp-${c.id}`, kind: "CompetencyPendingApproval",
        employeeId: c.employeeId, employeeName: empName(e), employeeNameAr: empNameAr(e),
        planId: c.planId, planName: p?.name ?? "?", planNameAr: p?.nameAr ?? p?.name ?? "?",
        riskLevel: "Medium",
        detail: "Awaiting supervisor approval", detailKey: "competencyPendingApproval",
        recommendation: "Escalate to supervisor", recommendationKey: "escalateSupervisor",
      });
    }
  }

  // 3. Employees missing required mandatory plans
  for (const p of plans) {
    if (!p.isMandatory || p.status !== "Active") continue;
    const targets = (p.targetEmployeeIds ?? []) as number[];
    for (const empId of targets) {
      const e = empById.get(empId);
      const hasComp = competencies.some((c) => c.employeeId === empId && c.planId === p.id && c.overallResult === "Competent");
      if (!hasComp && p.requiresCompetency) {
        const isCritical = p.riskLevel === "Critical";
        gaps.push({
          id: `mp-${p.id}-${empId}`, kind: "MandatoryNotCompleted",
          employeeId: empId, employeeName: empName(e), employeeNameAr: empNameAr(e),
          planId: p.id, planName: p.name, planNameAr: p.nameAr ?? p.name,
          riskLevel: isCritical ? "Critical" : (p.riskLevel === "High" ? "High" : "Medium"),
          detail: `Mandatory training "${p.name}" not completed`,
          detailKey: "mandatoryNotCompleted", detailParams: { plan: p.nameAr ?? p.name, planEn: p.name },
          recommendation: isCritical ? "Suspend related authorized tasks; assign training immediately" : "Assign training",
          recommendationKey: isCritical ? "suspendAndAssign" : "assignTraining",
        });
      }
    }
  }

  // Summary by risk
  const summary = {
    total: gaps.length,
    critical: gaps.filter((g) => g.riskLevel === "Critical").length,
    high: gaps.filter((g) => g.riskLevel === "High").length,
    medium: gaps.filter((g) => g.riskLevel === "Medium").length,
    low: gaps.filter((g) => g.riskLevel === "Low").length,
  };

  res.json({ summary, gaps });
});

function certificates_global_check(_e: number, _p: number, _certs: unknown[]): boolean {
  return false;
}

// ============ TRAINING APPROVALS ============
router.get("/training-approvals", async (_req, res): Promise<void> => {
  const rows = await db.select().from(trainingApprovalsTable).orderBy(desc(trainingApprovalsTable.createdAt));
  res.json(rows);
});

router.post("/training-approvals/:id/decide", requireRole("Super Admin", "Quality Manager", "Lab Supervisor", "Department Manager"), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const decision = req.body?.decision; // Approved | Rejected
  const [row] = await db.update(trainingApprovalsTable).set({
    decision, decidedAt: new Date(), approverName: req.user?.fullName,
    notes: req.body?.notes || null,
  }).where(eq(trainingApprovalsTable.id, id)).returning();
  await audit(req, "approvals", decision === "Approved" ? "approve" : "reject", id, null, row);
  res.json(row);
});

// ============ NOTIFICATIONS (mark all read) ============
router.post("/notifications/mark-all-read", async (req, res): Promise<void> => {
  await db.update(notificationsTable).set({ read: true }).where(
    req.user?.id ? eq(notificationsTable.targetUserId, req.user.id) : sql`1=1`,
  );
  res.json({ ok: true });
});

// ============ LOOKUPS for FE ============
router.get("/lookups/all", async (_req, res): Promise<void> => {
  const [employees, departments, jobTitles, plans] = await Promise.all([
    db.select().from(employeesTable),
    db.select().from(departmentsTable),
    db.select().from(jobTitlesTable),
    db.select().from(trainingPlansTable),
  ]);
  res.json({ employees, departments, jobTitles, plans });
});

export default router;
