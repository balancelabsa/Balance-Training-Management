import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, rolePermissionsTable } from "@workspace/db";
import { audit } from "../lib/audit";
import {
  requirePerm,
  PERMISSIONS,
  PERMISSION_KEYS,
  MANAGED_ROLES,
  invalidatePermissionCache,
  getEffectivePermissions,
  canonicalRole,
  ROLE_SYSTEM_ADMIN,
} from "../lib/permissions";

const router: IRouter = Router();

router.get("/permissions", async (_req, res): Promise<void> => {
  res.json(PERMISSION_KEYS.map((key) => ({ key })));
});

router.get("/me/permissions", async (req, res): Promise<void> => {
  if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
  const perms = await getEffectivePermissions(req.user.role);
  res.json({ role: req.user.role, permissions: Array.from(perms) });
});

router.get("/role-permissions", requirePerm(PERMISSIONS.ROLES_MANAGE), async (_req, res): Promise<void> => {
  const rows = await db.select().from(rolePermissionsTable);
  res.json(rows);
});

router.patch("/role-permissions", requirePerm(PERMISSIONS.ROLES_MANAGE), async (req, res): Promise<void> => {
  const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
  const valid = updates.filter(
    (u: any) =>
      typeof u?.role === "string" &&
      typeof u?.permKey === "string" &&
      typeof u?.allowed === "boolean" &&
      (MANAGED_ROLES as readonly string[]).includes(u.role) &&
      (PERMISSION_KEYS as string[]).includes(u.permKey),
  );
  // Block edits that would remove System Admin's roles.manage / users.manage —
  // otherwise admins could lock themselves out.
  for (const u of valid) {
    if (
      canonicalRole(u.role) === ROLE_SYSTEM_ADMIN &&
      !u.allowed &&
      (u.permKey === PERMISSIONS.ROLES_MANAGE || u.permKey === PERMISSIONS.USERS_MANAGE)
    ) {
      res.status(403).json({ error: "Cannot remove core admin permissions from System Admin" });
      return;
    }
  }
  for (const u of valid) {
    const existing = await db
      .select()
      .from(rolePermissionsTable)
      .where(and(eq(rolePermissionsTable.role, u.role), eq(rolePermissionsTable.permKey, u.permKey)));
    if (existing.length > 0) {
      await db
        .update(rolePermissionsTable)
        .set({ allowed: u.allowed, updatedAt: new Date() })
        .where(and(eq(rolePermissionsTable.role, u.role), eq(rolePermissionsTable.permKey, u.permKey)));
    } else {
      await db.insert(rolePermissionsTable).values({ role: u.role, permKey: u.permKey, allowed: u.allowed });
    }
  }
  invalidatePermissionCache();
  await audit(req, "permissions", "update-role-perms", null, null, { count: valid.length, updates: valid });
  const rows = await db.select().from(rolePermissionsTable);
  res.json(rows);
});

export default router;
