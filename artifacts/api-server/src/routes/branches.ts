import { Router, type IRouter } from "express";
import { db, branchesTable } from "@workspace/db";
import { ListBranchesResponse, CreateBranchBody } from "@workspace/api-zod";
import { audit } from "../lib/audit";

const router: IRouter = Router();

router.get("/branches", async (_req, res): Promise<void> => {
  const rows = await db.select().from(branchesTable).orderBy(branchesTable.id);
  res.json(ListBranchesResponse.parse(rows));
});

router.post("/branches", async (req, res): Promise<void> => {
  const p = CreateBranchBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [row] = await db.insert(branchesTable).values(p.data).returning();
  await audit(req, "branches", "create", row.id, null, row);
  res.status(201).json(row);
});

export default router;
