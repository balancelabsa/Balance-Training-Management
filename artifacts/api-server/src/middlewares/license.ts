import type { Request, Response, NextFunction } from "express";
import { db, auditLogsTable } from "@workspace/db";
import { getLicense, isLocked, PLATFORM_OWNER_ROLE } from "../lib/license";

/**
 * Paths that remain available even when the system is locked.
 * Allows the lock screen / banner to render and the Platform Owner to log in.
 */
const ALWAYS_OPEN = new Set([
  "/healthz",
  "/auth/login",
  "/auth/logout",
  "/auth/me",
  "/license/status",
  "/branding",
]);

// Only the platform owner area itself is unconditionally open (its own
// requirePlatformOwner middleware enforces access). Everything else — including
// certificate verification and uploads — is blocked while the system is locked.
const ALWAYS_OPEN_PREFIXES = ["/platform/"];

export async function gateLockedSystem(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  // Mounted under /api, so req.path here is e.g. /auth/login
  const p = req.path;
  if (ALWAYS_OPEN.has(p)) {
    next();
    return;
  }
  if (ALWAYS_OPEN_PREFIXES.some((pre) => p.startsWith(pre))) {
    next();
    return;
  }
  const license = await getLicense();
  if (!isLocked(license)) {
    next();
    return;
  }
  if (req.user?.role === PLATFORM_OWNER_ROLE) {
    next();
    return;
  }
  res.status(423).json({
    error: "System locked",
    code: "SYSTEM_LOCKED",
    message: "The system is temporarily locked by the platform owner.",
  });
}

export async function requirePlatformOwner(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.user) {
    // Record unauthenticated probe of an owner-only endpoint.
    await db.insert(auditLogsTable).values({
      userId: null,
      userName: "anonymous",
      action: "unauthorized-owner-access",
      module: "platform",
      ipAddress: req.ip ?? null,
      newData: JSON.stringify({ path: req.path, method: req.method, role: null }),
    }).catch(() => {});
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (req.user.role !== PLATFORM_OWNER_ROLE) {
    await db.insert(auditLogsTable).values({
      userId: req.user.id,
      userName: req.user.fullName,
      action: "unauthorized-owner-access",
      module: "platform",
      ipAddress: req.ip ?? null,
      newData: JSON.stringify({ path: req.path, method: req.method, role: req.user.role }),
    }).catch(() => {});
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}
