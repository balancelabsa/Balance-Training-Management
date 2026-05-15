import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, departmentsTable } from "@workspace/db";
import {
  ListDepartmentsResponse,
  CreateDepartmentBody,
  UpdateDepartmentBody,
  UpdateDepartmentParams,
  UpdateDepartmentResponse,
  DeleteDepartmentParams,
} from "@workspace/api-zod";
import { audit } from "../lib/audit";
import { requireRole } from "../middlewares/auth";
import { requirePerm, PERMISSIONS } from "../lib/permissions";

const ADMIN_ROLES = ["Super Admin"];

const router: IRouter = Router();

router.get("/departments", async (_req, res): Promise<void> => {
  const rows = await db.select().from(departmentsTable).orderBy(departmentsTable.id);
  res.json(ListDepartmentsResponse.parse(rows));
});

router.post("/departments", requirePerm(PERMISSIONS.EMPLOYEES_EDIT), async (req, res): Promise<void> => {
  const p = CreateDepartmentBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [row] = await db.insert(departmentsTable).values(p.data).returning();
  await audit(req, "departments", "create", row.id, null, row);
  res.status(201).json(row);
});

router.patch("/departments/:id", requirePerm(PERMISSIONS.EMPLOYEES_EDIT), async (req, res): Promise<void> => {
  const params = UpdateDepartmentParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const p = UpdateDepartmentBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [row] = await db.update(departmentsTable).set(p.data).where(eq(departmentsTable.id, params.data.id)).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  await audit(req, "departments", "update", row.id, null, row);
  res.json(UpdateDepartmentResponse.parse(row));
});

router.delete("/departments/:id", requirePerm(PERMISSIONS.EMPLOYEES_EDIT), async (req, res): Promise<void> => {
  const params = DeleteDepartmentParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  await db.delete(departmentsTable).where(eq(departmentsTable.id, params.data.id));
  await audit(req, "departments", "delete", params.data.id);
  res.status(204).end();
});

export default router;
