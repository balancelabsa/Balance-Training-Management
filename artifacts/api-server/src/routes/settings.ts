import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, settingsTable } from "@workspace/db";
import { GetSettingsResponse, UpdateSettingsBody } from "@workspace/api-zod";
import { audit } from "../lib/audit";
import { requirePerm, PERMISSIONS } from "../lib/permissions";

const router: IRouter = Router();

async function ensureSettings() {
  const [row] = await db.select().from(settingsTable).where(eq(settingsTable.id, 1));
  if (row) return row;
  const [created] = await db.insert(settingsTable).values({ id: 1 }).returning();
  return created;
}

router.get("/settings", async (_req, res): Promise<void> => {
  const row = await ensureSettings();
  res.json(GetSettingsResponse.parse({ ...row, defaultPassingScore: Number(row.defaultPassingScore) }));
});

router.patch("/settings", requirePerm(PERMISSIONS.SETTINGS_MANAGE), async (req, res): Promise<void> => {
  const p = UpdateSettingsBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  await ensureSettings();
  const cleaned: any = Object.fromEntries(
    Object.entries(p.data).filter(([, v]) => v !== null && v !== undefined),
  );
  if (cleaned.defaultPassingScore != null) cleaned.defaultPassingScore = String(cleaned.defaultPassingScore);
  const [row] = await db.update(settingsTable).set(cleaned).where(eq(settingsTable.id, 1)).returning();
  await audit(req, "settings", "update", 1, null, row);
  res.json(GetSettingsResponse.parse({ ...row, defaultPassingScore: Number(row.defaultPassingScore) }));
});

export default router;
