import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { ListUsersResponse, CreateUserBody, UpdateUserBody } from "@workspace/api-zod";
import { hashPassword } from "../lib/auth";
import { audit } from "../lib/audit";

const router: IRouter = Router();

const sel = {
  id: usersTable.id,
  email: usersTable.email,
  fullName: usersTable.fullName,
  role: usersTable.role,
  active: usersTable.active,
  employeeId: usersTable.employeeId,
  createdAt: usersTable.createdAt,
};

router.get("/users", async (_req, res): Promise<void> => {
  const rows = await db.select(sel).from(usersTable).orderBy(desc(usersTable.createdAt));
  res.json(ListUsersResponse.parse(rows));
});

router.post("/users", async (req, res): Promise<void> => {
  const p = CreateUserBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const passwordHash = await hashPassword(p.data.password);
  const [row] = await db.insert(usersTable).values({
    email: p.data.email,
    fullName: p.data.fullName,
    role: p.data.role,
    passwordHash,
    employeeId: p.data.employeeId ?? null,
  }).returning(sel);
  await audit(req, "users", "create", row.id, null, row);
  res.status(201).json(row);
});

router.patch("/users/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = UpdateUserBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const cleaned: any = {};
  if (p.data.fullName != null) cleaned.fullName = p.data.fullName;
  if (p.data.role != null) cleaned.role = p.data.role;
  if (p.data.active != null) cleaned.active = p.data.active;
  if (p.data.password != null) cleaned.passwordHash = await hashPassword(p.data.password);
  const [row] = await db.update(usersTable).set(cleaned).where(eq(usersTable.id, id)).returning(sel);
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  await audit(req, "users", "update", id, null, row);
  res.json(row);
});

export default router;
