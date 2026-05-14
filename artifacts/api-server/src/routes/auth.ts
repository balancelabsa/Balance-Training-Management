import { Router, type IRouter } from "express";
import { eq, or, and, count, sql } from "drizzle-orm";
import {
  db,
  usersTable,
  videoAssignmentsTable,
  certificatesTable,
  notificationsTable,
  employeesTable,
} from "@workspace/db";
import {
  LoginBody,
  LoginResponse,
  GetMeResponse,
  GetPortalDashboardResponse,
} from "@workspace/api-zod";
import { verifyPassword, createSession, deleteSession, SESSION_COOKIE } from "../lib/auth";
import { audit } from "../lib/audit";
import { getLicense, isLocked, PLATFORM_OWNER_ROLE } from "../lib/license";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message, code: "VALIDATION_FAILED" });
    return;
  }
  const loginId = parsed.data.loginId.trim();
  const [user] = await db
    .select()
    .from(usersTable)
    .where(or(eq(usersTable.email, loginId), eq(usersTable.username, loginId)));
  if (!user || !user.active) {
    await audit(req, "auth", "login-failed", null, null, { loginId, reason: !user ? "unknown-user" : "inactive" });
    res.status(401).json({ error: "Invalid credentials", code: "INVALID_CREDENTIALS" });
    return;
  }
  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok) {
    await audit(req, "auth", "login-failed", user.id, null, { loginId, reason: "bad-password" });
    res.status(401).json({ error: "Invalid credentials", code: "INVALID_CREDENTIALS" });
    return;
  }
  // While system is locked, only the Platform Owner can sign in.
  const license = await getLicense();
  if (isLocked(license) && user.role !== PLATFORM_OWNER_ROLE) {
    await audit(
      { ...req, user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role, active: user.active, employeeId: user.employeeId } } as any,
      "auth",
      "login-blocked-locked",
      user.id,
    );
    res.status(423).json({ error: "System locked", code: "SYSTEM_LOCKED" });
    return;
  }
  await db.update(usersTable).set({ lastLoginAt: new Date() }).where(eq(usersTable.id, user.id));
  const { token, expiresAt } = await createSession(user.id);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    path: "/",
  });
  await audit({ ...req, user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role, active: user.active, employeeId: user.employeeId } } as any, "auth", "login", user.id);
  res.json(
    LoginResponse.parse({
      id: user.id,
      email: user.email,
      username: user.username ?? null,
      fullName: user.fullName,
      role: user.role,
      employeeId: user.employeeId,
      lastLoginAt: new Date().toISOString(),
    }),
  );
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
  if (token) await deleteSession(token);
  res.clearCookie(SESSION_COOKIE, { path: "/" });
  res.status(204).end();
});

router.get("/auth/me", async (req, res): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized", code: "UNAUTHORIZED" });
    return;
  }
  res.json(
    GetMeResponse.parse({
      id: req.user.id,
      email: req.user.email,
      username: req.user.username ?? null,
      fullName: req.user.fullName,
      role: req.user.role,
      employeeId: req.user.employeeId,
      lastLoginAt: req.user.lastLoginAt ? new Date(req.user.lastLoginAt).toISOString() : null,
    }),
  );
});

router.get("/portal/me/dashboard", requireAuth, async (req, res): Promise<void> => {
  const empId = req.user?.employeeId ?? null;
  if (!empId) {
    res.status(403).json({ error: "Not an employee account", code: "NOT_EMPLOYEE" });
    return;
  }
  const [emp] = await db
    .select({ id: employeesTable.id, fullName: employeesTable.fullName })
    .from(employeesTable)
    .where(eq(employeesTable.id, empId));
  if (!emp) {
    res.status(404).json({ error: "Employee not found" });
    return;
  }
  const [assigned] = await db
    .select({ c: count() })
    .from(videoAssignmentsTable)
    .where(eq(videoAssignmentsTable.employeeId, empId));
  const [completed] = await db
    .select({ c: count() })
    .from(videoAssignmentsTable)
    .where(and(eq(videoAssignmentsTable.employeeId, empId), eq(videoAssignmentsTable.finalStatus, "Passed")));
  const [pending] = await db
    .select({ c: count() })
    .from(videoAssignmentsTable)
    .where(
      and(
        eq(videoAssignmentsTable.employeeId, empId),
        sql`${videoAssignmentsTable.finalStatus} = 'Pending'`,
      ),
    );
  const [certs] = await db
    .select({ c: count() })
    .from(certificatesTable)
    .where(eq(certificatesTable.employeeId, empId));
  const [unread] = await db
    .select({ c: count() })
    .from(notificationsTable)
    .where(
      and(
        or(
          eq(notificationsTable.targetUserId, req.user!.id),
          sql`${notificationsTable.targetUserId} is null`,
        ),
        eq(notificationsTable.read, false),
      ),
    );
  res.json(
    GetPortalDashboardResponse.parse({
      employeeId: emp.id,
      employeeName: emp.fullName,
      assignedVideos: assigned?.c ?? 0,
      completedVideos: completed?.c ?? 0,
      pendingExams: pending?.c ?? 0,
      certificates: certs?.c ?? 0,
      unreadNotifications: unread?.c ?? 0,
    }),
  );
});

export default router;
