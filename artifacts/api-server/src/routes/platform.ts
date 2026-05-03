import { Router, type IRouter, type Request, type Response } from "express";
import { z } from "zod";
import { db, sessionsTable, usersTable, auditLogsTable } from "@workspace/db";
import { and, ne, eq, desc } from "drizzle-orm";
import { audit } from "../lib/audit";
import { getLicense, setLicense, publicLicenseStatus, PLATFORM_OWNER_ROLE } from "../lib/license";
import { requirePlatformOwner } from "../middlewares/license";

const router: IRouter = Router();

// Public-safe: used by banner & locked screen
router.get("/license/status", async (_req: Request, res: Response): Promise<void> => {
  const row = await getLicense();
  res.json(publicLicenseStatus(row));
});

router.use("/platform", requirePlatformOwner);

// Full license details for the Owner UI
router.get("/platform/license", async (_req: Request, res: Response): Promise<void> => {
  const row = await getLicense();
  res.json(row);
});

const DateOrNull = z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null()]).optional();
const LicensePatch = z.object({
  paymentDueDate: DateOrNull,
  renewalEndDate: DateOrNull,
  reminderDays: z.number().int().min(0).max(365).optional(),
  gracePeriodDays: z.number().int().min(0).max(365).optional(),
  paymentMessageEn: z.union([z.string().max(2000), z.null()]).optional(),
  paymentMessageAr: z.union([z.string().max(2000), z.null()]).optional(),
}).strict();

router.patch("/platform/license", async (req: Request, res: Response): Promise<void> => {
  const p = LicensePatch.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const before = await getLicense();
  const row = await setLicense(p.data as any);
  await audit(req, "license", "settings-update", 1, before, row);
  res.json(row);
});

const LockBody = z.object({ reason: z.string().max(500).optional() }).strict();

router.post("/platform/lock", async (req: Request, res: Response): Promise<void> => {
  const p = LockBody.safeParse(req.body ?? {});
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const before = await getLicense();
  const row = await setLicense({
    status: "locked",
    lockedAt: new Date(),
    lockedBy: req.user!.email,
    lockReason: p.data.reason ?? null,
  });
  // Invalidate all non-owner sessions immediately
  const owners = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.role, PLATFORM_OWNER_ROLE));
  const ownerIds = owners.map((o) => o.id);
  if (ownerIds.length === 0) {
    await db.delete(sessionsTable);
  } else {
    // delete sessions that are NOT owned by an owner
    for (const session of await db.select().from(sessionsTable)) {
      if (!ownerIds.includes(session.userId)) {
        await db.delete(sessionsTable).where(eq(sessionsTable.token, session.token));
      }
    }
  }
  await audit(req, "license", "lock", 1, before, { reason: p.data.reason ?? null });
  res.json(row);
});

const UnlockBody = z.object({
  renewalEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
}).strict();

router.post("/platform/unlock", async (req: Request, res: Response): Promise<void> => {
  const p = UnlockBody.safeParse(req.body ?? {});
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const before = await getLicense();
  const row = await setLicense({
    status: "active",
    lockedAt: null,
    lockedBy: null,
    lockReason: null,
    ...(p.data.renewalEndDate ? { renewalEndDate: p.data.renewalEndDate } : {}),
  });
  await audit(req, "license", "unlock", 1, before, { renewalEndDate: p.data.renewalEndDate ?? null });
  res.json(row);
});

router.get("/platform/audit", async (req: Request, res: Response): Promise<void> => {
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const rows = await db
    .select()
    .from(auditLogsTable)
    .orderBy(desc(auditLogsTable.createdAt))
    .limit(limit);
  res.json(rows);
});

// Banner dismissal — recorded for audit only
router.post("/license/dismiss", async (req: Request, res: Response): Promise<void> => {
  if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
  await audit(req, "license", "banner-dismissed", 1, null, null);
  res.status(204).end();
});

export default router;

/** Helper used by /users routes to exclude the platform owner from listings */
export const excludeOwner = ne(usersTable.role, PLATFORM_OWNER_ROLE);
export const ownerCondition = and; // re-export for convenience
