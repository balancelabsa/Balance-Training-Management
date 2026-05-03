import type { Request } from "express";
import { db, auditLogsTable } from "@workspace/db";

export async function audit(
  req: Request,
  module: string,
  action: string,
  entityId?: number | null,
  oldData?: unknown,
  newData?: unknown,
): Promise<void> {
  await db.insert(auditLogsTable).values({
    userId: req.user?.id ?? null,
    userName: req.user?.fullName ?? "system",
    action,
    module,
    entityId: entityId ?? null,
    ipAddress: req.ip ?? null,
    oldData: oldData ? JSON.stringify(oldData) : null,
    newData: newData ? JSON.stringify(newData) : null,
  });
}
