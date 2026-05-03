import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { LoginBody, LoginResponse, GetMeResponse } from "@workspace/api-zod";
import { verifyPassword, createSession, deleteSession, SESSION_COOKIE } from "../lib/auth";
import { audit } from "../lib/audit";
import { getLicense, isLocked, PLATFORM_OWNER_ROLE } from "../lib/license";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message, code: "VALIDATION_FAILED" });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, parsed.data.email));
  if (!user || !user.active) {
    res.status(401).json({ error: "Invalid credentials", code: "INVALID_CREDENTIALS" });
    return;
  }
  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok) {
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
      fullName: user.fullName,
      role: user.role,
      employeeId: user.employeeId,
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
      fullName: req.user.fullName,
      role: req.user.role,
      employeeId: req.user.employeeId,
    }),
  );
});

export default router;
