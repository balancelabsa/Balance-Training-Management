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

export default router;
