import type { Request, Response, NextFunction } from "express";
import { getUserBySessionToken, SESSION_COOKIE } from "../lib/auth";

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: string;
  active: boolean;
  employeeId: number | null;
  username?: string | null;
  lastLoginAt?: Date | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function attachUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
  if (token) {
    const user = await getUserBySessionToken(token);
    if (user && user.active) req.user = user;
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

export function requireRole(...roles: string[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    if (!roles.includes(req.user.role)) {
      // Log unauthorized attempts to the audit trail.
      try {
        const { audit } = await import("../lib/audit");
        await audit(req, "security", "unauthorized-access", req.user.id, null, {
          path: req.path,
          method: req.method,
          requiredRoles: roles,
          role: req.user.role,
        });
      } catch { /* swallow */ }
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    next();
  };
}
