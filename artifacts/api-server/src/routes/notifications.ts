import { Router, type IRouter } from "express";
import { eq, or, isNull, desc } from "drizzle-orm";
import { db, notificationsTable } from "@workspace/db";
import { ListNotificationsResponse, MarkNotificationReadResponse } from "@workspace/api-zod";
import { audit } from "../lib/audit";

const router: IRouter = Router();

router.get("/notifications", async (req, res): Promise<void> => {
  const userId = req.user?.id ?? -1;
  const rows = await db
    .select()
    .from(notificationsTable)
    .where(or(isNull(notificationsTable.targetUserId), eq(notificationsTable.targetUserId, userId)))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(100);
  res.json(ListNotificationsResponse.parse(rows));
});

router.patch("/notifications/:id/read", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const userId = req.user?.id ?? -1;
  // Ownership check: must be addressed to this user (or a broadcast they can see)
  const [existing] = await db.select().from(notificationsTable).where(eq(notificationsTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  if (existing.targetUserId !== null && existing.targetUserId !== userId) {
    res.status(403).json({ error: "Forbidden" }); return;
  }
  const [row] = await db.update(notificationsTable).set({ read: true }).where(eq(notificationsTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  await audit(req, "notifications", "read", id);
  res.json(MarkNotificationReadResponse.parse(row));
});

export default router;
