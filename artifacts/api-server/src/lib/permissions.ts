import { db, rolePermissionsTable, userScopesTable } from "@workspace/db";
import { and, eq, inArray } from "drizzle-orm";
import type { Request } from "express";

// Canonical role names used by the permission system.
export const ROLE_SYSTEM_ADMIN = "System Admin";
export const ROLE_TRAINING_SUPERVISOR = "Training Supervisor";
export const ROLE_DEPARTMENT_HEAD = "Department Head";
export const ROLE_EMPLOYEE = "Employee";
export const ROLE_PLATFORM_OWNER = "Platform Owner";

export const MANAGED_ROLES = [
  ROLE_SYSTEM_ADMIN,
  ROLE_TRAINING_SUPERVISOR,
  ROLE_DEPARTMENT_HEAD,
  ROLE_EMPLOYEE,
] as const;

// Map legacy role names to a canonical role for permission lookup so existing
// seeded users (Super Admin / Quality Manager / Trainer) keep working.
const LEGACY_ROLE_MAP: Record<string, string> = {
  "Super Admin": ROLE_SYSTEM_ADMIN,
  "Quality Manager": ROLE_SYSTEM_ADMIN,
  "Trainer": ROLE_TRAINING_SUPERVISOR,
  "Lab Supervisor": ROLE_TRAINING_SUPERVISOR,
  "Department Manager": ROLE_DEPARTMENT_HEAD,
};

export function canonicalRole(role: string | undefined | null): string {
  if (!role) return ROLE_EMPLOYEE;
  return LEGACY_ROLE_MAP[role] ?? role;
}

// Permission catalog. Keep keys stable — they're stored in the DB.
export const PERMISSIONS = {
  EMPLOYEES_VIEW: "employees.view",
  EMPLOYEES_CREATE: "employees.create",
  EMPLOYEES_EDIT: "employees.edit",
  EMPLOYEES_DELETE: "employees.delete",
  TRAINING_VIEW: "training.view",
  TRAINING_CREATE: "training.create",
  TRAINING_EDIT: "training.edit",
  TRAINING_DELETE: "training.delete",
  TRAINING_ASSIGN: "training.assign",
  EXAMS_VIEW: "exams.view",
  EXAMS_CREATE: "exams.create",
  EXAMS_EDIT: "exams.edit",
  RESULTS_VIEW: "results.view",
  CERTIFICATES_VIEW: "certificates.view",
  CERTIFICATES_ISSUE: "certificates.issue",
  REPORTS_VIEW: "reports.view",
  REPORTS_EXPORT_PDF: "reports.export.pdf",
  REPORTS_EXPORT_EXCEL: "reports.export.excel",
  AUDIT_VIEW: "audit.view",
  USERS_MANAGE: "users.manage",
  ROLES_MANAGE: "roles.manage",
  SETTINGS_MANAGE: "settings.manage",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_KEYS: PermissionKey[] = Object.values(PERMISSIONS);

// Default permission grants for each managed role.
const ALL_PERMS = new Set<string>(PERMISSION_KEYS);
const SUPERVISOR_PERMS = new Set<string>([
  PERMISSIONS.EMPLOYEES_VIEW,
  PERMISSIONS.TRAINING_VIEW,
  PERMISSIONS.TRAINING_CREATE,
  PERMISSIONS.TRAINING_EDIT,
  PERMISSIONS.TRAINING_DELETE,
  PERMISSIONS.TRAINING_ASSIGN,
  PERMISSIONS.EXAMS_VIEW,
  PERMISSIONS.EXAMS_CREATE,
  PERMISSIONS.EXAMS_EDIT,
  PERMISSIONS.RESULTS_VIEW,
  PERMISSIONS.CERTIFICATES_VIEW,
  PERMISSIONS.CERTIFICATES_ISSUE,
  PERMISSIONS.REPORTS_VIEW,
  PERMISSIONS.REPORTS_EXPORT_PDF,
  PERMISSIONS.REPORTS_EXPORT_EXCEL,
]);
const DEPT_HEAD_PERMS = new Set<string>([
  PERMISSIONS.EMPLOYEES_VIEW,
  PERMISSIONS.TRAINING_VIEW,
  PERMISSIONS.EXAMS_VIEW,
  PERMISSIONS.RESULTS_VIEW,
  PERMISSIONS.CERTIFICATES_VIEW,
  PERMISSIONS.REPORTS_VIEW,
  PERMISSIONS.REPORTS_EXPORT_PDF,
  PERMISSIONS.REPORTS_EXPORT_EXCEL,
]);

const DEFAULT_GRANTS: Record<string, Set<string>> = {
  [ROLE_SYSTEM_ADMIN]: ALL_PERMS,
  [ROLE_TRAINING_SUPERVISOR]: SUPERVISOR_PERMS,
  [ROLE_DEPARTMENT_HEAD]: DEPT_HEAD_PERMS,
  [ROLE_EMPLOYEE]: new Set<string>(),
};

export function defaultsFor(role: string): Set<string> {
  return DEFAULT_GRANTS[canonicalRole(role)] ?? new Set<string>();
}

// Idempotent seed: insert a row for every (role, permKey) that is missing.
export async function seedRolePermissions(): Promise<void> {
  const existing = await db.select().from(rolePermissionsTable);
  const have = new Set(existing.map((r) => `${r.role}::${r.permKey}`));
  const inserts: { role: string; permKey: string; allowed: boolean }[] = [];
  for (const role of MANAGED_ROLES) {
    const grants = DEFAULT_GRANTS[role] ?? new Set<string>();
    for (const key of PERMISSION_KEYS) {
      if (!have.has(`${role}::${key}`)) {
        inserts.push({ role, permKey: key, allowed: grants.has(key) });
      }
    }
  }
  if (inserts.length > 0) {
    await db.insert(rolePermissionsTable).values(inserts);
  }
}

// In-memory cache of role -> Set(allowed perms). Refreshed on writes.
let permCache: Map<string, Set<string>> | null = null;
let cacheLoadedAt = 0;
const CACHE_TTL_MS = 30_000;

export function invalidatePermissionCache(): void {
  permCache = null;
  cacheLoadedAt = 0;
}

async function loadCache(): Promise<Map<string, Set<string>>> {
  if (permCache && Date.now() - cacheLoadedAt < CACHE_TTL_MS) return permCache;
  const rows = await db.select().from(rolePermissionsTable);
  const map = new Map<string, Set<string>>();
  for (const row of rows) {
    if (!row.allowed) continue;
    let s = map.get(row.role);
    if (!s) { s = new Set<string>(); map.set(row.role, s); }
    s.add(row.permKey);
  }
  permCache = map;
  cacheLoadedAt = Date.now();
  return map;
}

export async function getEffectivePermissions(role: string): Promise<Set<string>> {
  const cache = await loadCache();
  const canonical = canonicalRole(role);
  // If the canonical role has no DB row yet (e.g. not seeded), fall back to defaults.
  return cache.get(canonical) ?? new Set<string>(defaultsFor(canonical));
}

export async function userHasPermission(role: string | undefined | null, key: PermissionKey): Promise<boolean> {
  if (!role) return false;
  if (role === ROLE_PLATFORM_OWNER) return true; // platform owner is unrestricted
  const perms = await getEffectivePermissions(role);
  return perms.has(key);
}

// Express middleware. Logs failed attempts to the audit trail and returns 403.
export function requirePerm(key: PermissionKey) {
  return async (req: Request, res: any, next: any): Promise<void> => {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const ok = await userHasPermission(req.user.role, key);
    if (!ok) {
      // Record the unauthorized access attempt.
      try {
        const { audit } = await import("./audit");
        await audit(req, "security", "unauthorized-access", req.user.id, null, {
          path: req.path,
          method: req.method,
          required: key,
          role: req.user.role,
        });
      } catch { /* swallow audit errors */ }
      res.status(403).json({ error: "Forbidden", required: key });
      return;
    }
    next();
  };
}

// Scope helpers ----------------------------------------------------------

export type UserScope =
  | { type: "all" }
  | { type: "department"; ids: number[] }
  | { type: "branch"; ids: number[] }
  | { type: "job_title"; ids: number[] };

export async function getUserScopes(userId: number): Promise<UserScope[]> {
  const rows = await db.select().from(userScopesTable).where(eq(userScopesTable.userId, userId));
  if (rows.length === 0) return [{ type: "all" }];
  const grouped: Record<string, number[]> = {};
  let all = false;
  for (const r of rows) {
    if (r.scopeType === "all") { all = true; continue; }
    grouped[r.scopeType] = grouped[r.scopeType] ?? [];
    if (r.scopeId != null) grouped[r.scopeType].push(r.scopeId);
  }
  if (all) return [{ type: "all" }];
  const out: UserScope[] = [];
  if (grouped.department) out.push({ type: "department", ids: grouped.department });
  if (grouped.branch) out.push({ type: "branch", ids: grouped.branch });
  if (grouped.job_title) out.push({ type: "job_title", ids: grouped.job_title });
  return out.length > 0 ? out : [{ type: "all" }];
}

export async function setUserScopes(
  userId: number,
  scopes: { scopeType: string; scopeId: number | null }[],
): Promise<void> {
  await db.delete(userScopesTable).where(eq(userScopesTable.userId, userId));
  if (scopes.length === 0) return;
  await db.insert(userScopesTable).values(
    scopes.map((s) => ({ userId, scopeType: s.scopeType, scopeId: s.scopeId })),
  );
}

// For Department Head + Training Supervisor scope filtering on employees.
export interface ScopeFilterIds {
  unrestricted: boolean;
  departmentIds?: number[];
  branchIds?: number[];
  jobTitleIds?: number[];
}

export async function resolveEmployeeScopeFilter(
  userId: number,
  role: string,
): Promise<ScopeFilterIds> {
  const canonical = canonicalRole(role);
  // System Admin and Platform Owner see everything.
  if (canonical === ROLE_SYSTEM_ADMIN || role === ROLE_PLATFORM_OWNER) {
    return { unrestricted: true };
  }
  const scopes = await getUserScopes(userId);
  if (scopes.some((s) => s.type === "all")) return { unrestricted: true };
  const out: ScopeFilterIds = { unrestricted: false };
  for (const s of scopes) {
    if (s.type === "department") out.departmentIds = (out.departmentIds ?? []).concat(s.ids);
    if (s.type === "branch") out.branchIds = (out.branchIds ?? []).concat(s.ids);
    if (s.type === "job_title") out.jobTitleIds = (out.jobTitleIds ?? []).concat(s.ids);
  }
  // Department heads with no explicit scope rows see nothing (defensive default).
  if (canonical === ROLE_DEPARTMENT_HEAD && !out.departmentIds && !out.branchIds && !out.jobTitleIds) {
    return { unrestricted: false, departmentIds: [-1] };
  }
  return out;
}

export { eq as _eq, and as _and, inArray as _inArray };
