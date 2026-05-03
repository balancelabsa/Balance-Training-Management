import { eq } from "drizzle-orm";
import { db, licenseTable } from "@workspace/db";

export const PLATFORM_OWNER_ROLE = "Platform Owner";

export type LicenseRow = typeof licenseTable.$inferSelect;

export async function getLicense(): Promise<LicenseRow> {
  const [row] = await db.select().from(licenseTable).where(eq(licenseTable.id, 1));
  if (row) return row;
  const [created] = await db.insert(licenseTable).values({ id: 1 }).returning();
  return created;
}

export async function setLicense(patch: Partial<LicenseRow>): Promise<LicenseRow> {
  await getLicense();
  const [row] = await db
    .update(licenseTable)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(licenseTable.id, 1))
    .returning();
  return row;
}

export function isLocked(row: LicenseRow): boolean {
  return row.status === "locked";
}

/**
 * Compute a status payload safe to expose to admin/normal users for the banner.
 * Excludes any sensitive fields. Used for the public-ish /api/license/status endpoint.
 */
export function publicLicenseStatus(row: LicenseRow) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const renewal = row.renewalEndDate ? new Date(row.renewalEndDate) : null;
  const due = row.paymentDueDate ? new Date(row.paymentDueDate) : null;
  let phase: "active" | "reminder" | "due" | "grace" | "locked" = "active";
  let daysToRenewal: number | null = null;
  let daysSinceDue: number | null = null;

  if (row.status === "locked") {
    phase = "locked";
  } else if (renewal) {
    const diff = Math.floor((renewal.getTime() - today.getTime()) / 86_400_000);
    daysToRenewal = diff;
    if (diff < 0) {
      phase = Math.abs(diff) <= row.gracePeriodDays ? "grace" : "due";
    } else if (diff <= row.reminderDays) {
      phase = "reminder";
    }
  }
  if (due) {
    const diff = Math.floor((today.getTime() - new Date(due).getTime()) / 86_400_000);
    daysSinceDue = diff;
    if (diff > 0 && phase === "active") phase = "due";
  }

  return {
    status: row.status,
    phase,
    paymentDueDate: row.paymentDueDate,
    renewalEndDate: row.renewalEndDate,
    reminderDays: row.reminderDays,
    gracePeriodDays: row.gracePeriodDays,
    paymentMessageEn: row.paymentMessageEn,
    paymentMessageAr: row.paymentMessageAr,
    daysToRenewal,
    daysSinceDue,
  };
}
