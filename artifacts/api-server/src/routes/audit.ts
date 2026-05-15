import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, auditLogsTable } from "@workspace/db";
import { ListAuditLogsResponse } from "@workspace/api-zod";
import { requirePerm, PERMISSIONS } from "../lib/permissions";

const router: IRouter = Router();

router.get("/audit-logs", requirePerm(PERMISSIONS.AUDIT_VIEW), async (req, res): Promise<void> => {
  const moduleQ = typeof req.query.module === "string" ? req.query.module : undefined;
  const userId = req.query.userId ? Number(req.query.userId) : undefined;
  const where = and(
    moduleQ ? eq(auditLogsTable.module, moduleQ) : undefined,
    userId ? eq(auditLogsTable.userId, userId) : undefined,
  );
  const rows = await db
    .select()
    .from(auditLogsTable)
    .where(where)
    .orderBy(desc(auditLogsTable.createdAt))
    .limit(500);
  res.json(ListAuditLogsResponse.parse(rows));
});

// Per-record version history. Restricted to users holding AUDIT_VIEW (same
// gate as the global /audit-logs listing) so the timeline cannot be used as
// an IDOR-style data-exfiltration surface across modules. Module name is
// validated against an explicit allowlist of known modules.
const HISTORY_MODULE_ALLOWLIST = new Set<string>([
  "trainingPlans",
  "trainingSessions",
  "employees",
  "departments",
  "branches",
  "jobTitles",
  "videos",
  "exams",
  "competencies",
  "knowledgeAssets",
  "onboardingTemplates",
  "sops",
  "users",
  "settings",
  "certificates",
]);

router.get(
  "/audit-logs/entity/:module/:id",
  requirePerm(PERMISSIONS.AUDIT_VIEW),
  async (req, res): Promise<void> => {
    const moduleQ = String(req.params.module);
    const entityId = Number(req.params.id);
    if (!Number.isFinite(entityId)) { res.status(400).json({ error: "Bad id" }); return; }
    if (!HISTORY_MODULE_ALLOWLIST.has(moduleQ)) {
      res.status(400).json({ error: "Unsupported module" });
      return;
    }
    const rows = await db
      .select()
      .from(auditLogsTable)
      .where(and(eq(auditLogsTable.module, moduleQ), eq(auditLogsTable.entityId, entityId)))
      .orderBy(desc(auditLogsTable.createdAt))
      .limit(200);
    res.json(rows);
  },
);

export default router;
