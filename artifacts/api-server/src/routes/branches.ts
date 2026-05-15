import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, branchesTable } from "@workspace/db";
import {
  ListBranchesResponse,
  CreateBranchBody,
  UpdateBranchParams,
  DeleteBranchParams,
} from "@workspace/api-zod";
import { audit } from "../lib/audit";
import { requireRole } from "../middlewares/auth";
import { requirePerm, PERMISSIONS } from "../lib/permissions";

const ADMIN_ROLES = ["Super Admin"];

const router: IRouter = Router();

router.get("/branches", async (_req, res): Promise<void> => {
  const rows = await db.select().from(branchesTable).orderBy(branchesTable.id);
  res.json(ListBranchesResponse.parse(rows));
});

router.post("/branches", requirePerm(PERMISSIONS.EMPLOYEES_EDIT), async (req, res): Promise<void> => {
  const p = CreateBranchBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [row] = await db.insert(branchesTable).values(p.data).returning();
  await audit(req, "branches", "create", row.id, null, row);
  res.status(201).json(row);
});

router.patch("/branches/:id", requirePerm(PERMISSIONS.EMPLOYEES_EDIT), async (req, res): Promise<void> => {
  const params = UpdateBranchParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const p = CreateBranchBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [row] = await db.update(branchesTable).set(p.data).where(eq(branchesTable.id, params.data.id)).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  await audit(req, "branches", "update", row.id, null, row);
  res.json(row);
});

router.delete("/branches/:id", requirePerm(PERMISSIONS.EMPLOYEES_EDIT), async (req, res): Promise<void> => {
  const params = DeleteBranchParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  await db.delete(branchesTable).where(eq(branchesTable.id, params.data.id));
  await audit(req, "branches", "delete", params.data.id);
  res.status(204).end();
});

export default router;
