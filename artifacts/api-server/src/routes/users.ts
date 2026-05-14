import { Router, type IRouter } from "express";
import { and, eq, ne, desc } from "drizzle-orm";
import { db, usersTable, userScopesTable } from "@workspace/db";
import { ListUsersResponse, CreateUserBody, UpdateUserBody } from "@workspace/api-zod";
import { hashPassword } from "../lib/auth";
import { audit } from "../lib/audit";
import { PLATFORM_OWNER_ROLE } from "../lib/license";
import {
  requirePerm,
  PERMISSIONS,
  MANAGED_ROLES,
  setUserScopes,
  getUserScopes,
  invalidatePermissionCache,
  canonicalRole,
  ROLE_SYSTEM_ADMIN,
} from "../lib/permissions";

const router: IRouter = Router();

const sel = {
  id: usersTable.id,
  email: usersTable.email,
  username: usersTable.username,
  fullName: usersTable.fullName,
  role: usersTable.role,
  active: usersTable.active,
  employeeId: usersTable.employeeId,
  lastLoginAt: usersTable.lastLoginAt,
  createdAt: usersTable.createdAt,
};

function isManagedRole(role: string): boolean {
  return (MANAGED_ROLES as readonly string[]).includes(role) || canonicalRole(role) !== role;
}

// Returns the lowest-id System Admin (canonical) — treated as "main user" and
// protected from delete/disable so the system can't be locked out.
async function getMainSystemAdminId(): Promise<number | null> {
  const rows = await db.select({ id: usersTable.id, role: usersTable.role })
    .from(usersTable)
    .where(ne(usersTable.role, PLATFORM_OWNER_ROLE))
    .orderBy(usersTable.id);
  for (const r of rows) {
    if (canonicalRole(r.role) === ROLE_SYSTEM_ADMIN) return r.id;
  }
  return null;
}

router.get("/users", requirePerm(PERMISSIONS.USERS_MANAGE), async (_req, res): Promise<void> => {
  const rows = await db
    .select(sel)
    .from(usersTable)
    .where(ne(usersTable.role, PLATFORM_OWNER_ROLE))
    .orderBy(desc(usersTable.createdAt));
  res.json(ListUsersResponse.parse(rows));
});

router.post("/users", requirePerm(PERMISSIONS.USERS_MANAGE), async (req, res): Promise<void> => {
  const p = CreateUserBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  if (p.data.role === PLATFORM_OWNER_ROLE) {
    res.status(403).json({ error: "Cannot assign that role" });
    return;
  }
  if (!isManagedRole(p.data.role)) {
    res.status(400).json({ error: "Unknown role" });
    return;
  }
  const passwordHash = await hashPassword(p.data.password);
  const [row] = await db.insert(usersTable).values({
    email: p.data.email,
    username: p.data.username ?? null,
    fullName: p.data.fullName,
    role: p.data.role,
    passwordHash,
    employeeId: p.data.employeeId ?? null,
  }).returning(sel);
  if (p.data.scopes && p.data.scopes.length > 0) {
    await setUserScopes(row.id, p.data.scopes.map((s) => ({ scopeType: s.scopeType, scopeId: s.scopeId ?? null })));
  }
  await audit(req, "users", "create", row.id, null, row);
  res.status(201).json(row);
});

router.patch("/users/:id", requirePerm(PERMISSIONS.USERS_MANAGE), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const p = UpdateUserBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [target] = await db.select(sel).from(usersTable).where(eq(usersTable.id, id));
  if (!target) { res.status(404).json({ error: "Not found" }); return; }
  if (target.role === PLATFORM_OWNER_ROLE) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  if (p.data.role === PLATFORM_OWNER_ROLE) {
    res.status(403).json({ error: "Cannot assign that role" });
    return;
  }
  if (p.data.role != null && !isManagedRole(p.data.role)) {
    res.status(400).json({ error: "Unknown role" });
    return;
  }
  // Protect main user + self from being deactivated.
  const mainId = await getMainSystemAdminId();
  if (p.data.active === false && (id === mainId || id === req.user?.id)) {
    res.status(403).json({ error: "Cannot deactivate this account" });
    return;
  }
  // Don't let main system admin's role change away from System Admin.
  if (id === mainId && p.data.role != null && canonicalRole(p.data.role) !== ROLE_SYSTEM_ADMIN) {
    res.status(403).json({ error: "Cannot change role of main system admin" });
    return;
  }
  const cleaned: any = {};
  if (p.data.fullName != null) cleaned.fullName = p.data.fullName;
  if (p.data.username != null) cleaned.username = p.data.username;
  if (p.data.role != null) cleaned.role = p.data.role;
  if (p.data.active != null) cleaned.active = p.data.active;
  if (p.data.password != null) cleaned.passwordHash = await hashPassword(p.data.password);
  const [row] = await db
    .update(usersTable)
    .set(cleaned)
    .where(and(eq(usersTable.id, id), ne(usersTable.role, PLATFORM_OWNER_ROLE)))
    .returning(sel);
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  if (p.data.scopes != null) {
    await setUserScopes(id, p.data.scopes.map((s) => ({ scopeType: s.scopeType, scopeId: s.scopeId ?? null })));
  }
  await audit(req, "users", "update", id, target, row);
  res.json(row);
});

router.delete("/users/:id", requirePerm(PERMISSIONS.USERS_MANAGE), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [target] = await db.select(sel).from(usersTable).where(eq(usersTable.id, id));
  if (!target) { res.status(404).json({ error: "Not found" }); return; }
  if (target.role === PLATFORM_OWNER_ROLE) { res.status(403).json({ error: "Forbidden" }); return; }
  const mainId = await getMainSystemAdminId();
  if (id === mainId || id === req.user?.id) {
    res.status(403).json({ error: "Cannot delete this account" });
    return;
  }
  await db.delete(usersTable).where(eq(usersTable.id, id));
  await audit(req, "users", "delete", id, target, null);
  res.status(204).end();
});

router.patch("/users/:id/active", requirePerm(PERMISSIONS.USERS_MANAGE), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const active = Boolean(req.body?.active);
  const [target] = await db.select(sel).from(usersTable).where(eq(usersTable.id, id));
  if (!target) { res.status(404).json({ error: "Not found" }); return; }
  if (target.role === PLATFORM_OWNER_ROLE) { res.status(403).json({ error: "Forbidden" }); return; }
  const mainId = await getMainSystemAdminId();
  if (!active && (id === mainId || id === req.user?.id)) {
    res.status(403).json({ error: "Cannot deactivate this account" });
    return;
  }
  const [row] = await db.update(usersTable).set({ active }).where(eq(usersTable.id, id)).returning(sel);
  await audit(req, "users", active ? "activate" : "deactivate", id, target, row);
  res.json(row);
});

router.post("/users/:id/reset-password", requirePerm(PERMISSIONS.USERS_MANAGE), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const password = String(req.body?.password ?? "");
  if (password.length < 6) { res.status(400).json({ error: "Password too short" }); return; }
  const [target] = await db.select(sel).from(usersTable).where(eq(usersTable.id, id));
  if (!target) { res.status(404).json({ error: "Not found" }); return; }
  if (target.role === PLATFORM_OWNER_ROLE) { res.status(403).json({ error: "Forbidden" }); return; }
  const passwordHash = await hashPassword(password);
  const [row] = await db.update(usersTable).set({ passwordHash }).where(eq(usersTable.id, id)).returning(sel);
  await audit(req, "users", "reset-password", id, null, { id: row.id });
  res.json(row);
});

router.get("/users/:id/scopes", requirePerm(PERMISSIONS.USERS_MANAGE), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const rows = await db.select().from(userScopesTable).where(eq(userScopesTable.userId, id));
  res.json(rows);
});

router.put("/users/:id/scopes", requirePerm(PERMISSIONS.USERS_MANAGE), async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const scopes = Array.isArray(req.body?.scopes) ? req.body.scopes : [];
  await setUserScopes(id, scopes.map((s: any) => ({ scopeType: String(s.scopeType), scopeId: s.scopeId == null ? null : Number(s.scopeId) })));
  const rows = await db.select().from(userScopesTable).where(eq(userScopesTable.userId, id));
  invalidatePermissionCache();
  await audit(req, "users", "set-scopes", id, null, scopes);
  res.json(rows);
});

export default router;
export { getUserScopes };
