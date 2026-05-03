import { Router, type IRouter } from "express";
import { db, jobTitlesTable } from "@workspace/db";
import { ListJobTitlesResponse, CreateJobTitleBody } from "@workspace/api-zod";
import { audit } from "../lib/audit";

const router: IRouter = Router();

router.get("/job-titles", async (_req, res): Promise<void> => {
  const rows = await db.select().from(jobTitlesTable).orderBy(jobTitlesTable.id);
  res.json(ListJobTitlesResponse.parse(rows));
});

router.post("/job-titles", async (req, res): Promise<void> => {
  const p = CreateJobTitleBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [row] = await db.insert(jobTitlesTable).values(p.data).returning();
  await audit(req, "jobTitles", "create", row.id, null, row);
  res.status(201).json(row);
});

export default router;
