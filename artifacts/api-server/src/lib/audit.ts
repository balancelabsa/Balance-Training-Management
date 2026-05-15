import type { Request } from "express";
import { db, auditLogsTable } from "@workspace/db";

/**
 * Record an audit-trail entry. The optional `reason` is read from
 * `req.body.editReason` (passed by the UI when editing active/published
 * records) and merged into newData JSON so the History view can display it.
 */
export async function audit(
  req: Request,
  module: string,
  action: string,
  entityId?: number | null,
  oldData?: unknown,
  newData?: unknown,
): Promise<void> {
  const reason = typeof (req.body as any)?.editReason === "string"
    ? (req.body as any).editReason
    : undefined;
  const newWithReason = reason
    ? (newData && typeof newData === "object"
      ? { ...(newData as object), _editReason: reason }
      : { value: newData, _editReason: reason })
    : newData;
  await db.insert(auditLogsTable).values({
    userId: req.user?.id ?? null,
    userName: req.user?.fullName ?? "system",
    action,
    module,
    entityId: entityId ?? null,
    ipAddress: req.ip ?? null,
    oldData: oldData ? JSON.stringify(oldData) : null,
    newData: newWithReason ? JSON.stringify(newWithReason) : null,
  });
}
