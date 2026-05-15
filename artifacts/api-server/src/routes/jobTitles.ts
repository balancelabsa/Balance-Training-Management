import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, jobTitlesTable } from "@workspace/db";
import {
  ListJobTitlesResponse,
  CreateJobTitleBody,
  UpdateJobTitleParams,
  DeleteJobTitleParams,
} from "@workspace/api-zod";
import { audit } from "../lib/audit";
import { requireRole } from "../middlewares/auth";
import { requirePerm, PERMISSIONS } from "../lib/permissions";

const ADMIN_ROLES = ["Super Admin"];

const router: IRouter = Router();

router.get("/job-titles", async (_req, res): Promise<void> => {
  const rows = await db.select().from(jobTitlesTable).orderBy(jobTitlesTable.id);
  res.json(ListJobTitlesResponse.parse(rows));
});

router.post("/job-titles", requirePerm(PERMISSIONS.EMPLOYEES_EDIT), async (req, res): Promise<void> => {
  const p = CreateJobTitleBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [row] = await db.insert(jobTitlesTable).values(p.data).returning();
  await audit(req, "jobTitles", "create", row.id, null, row);
  res.status(201).json(row);
});

router.patch("/job-titles/:id", requirePerm(PERMISSIONS.EMPLOYEES_EDIT), async (req, res): Promise<void> => {
  const params = UpdateJobTitleParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const p = CreateJobTitleBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [row] = await db.update(jobTitlesTable).set(p.data).where(eq(jobTitlesTable.id, params.data.id)).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  await audit(req, "jobTitles", "update", row.id, null, row);
  res.json(row);
});

router.delete("/job-titles/:id", requirePerm(PERMISSIONS.EMPLOYEES_EDIT), async (req, res): Promise<void> => {
  const params = DeleteJobTitleParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  await db.delete(jobTitlesTable).where(eq(jobTitlesTable.id, params.data.id));
  await audit(req, "jobTitles", "delete", params.data.id);
  res.status(204).end();
});

export default router;
