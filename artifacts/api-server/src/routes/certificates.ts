import { Router, type IRouter } from "express";
import crypto from "node:crypto";
import { eq, desc } from "drizzle-orm";
import {
  db,
  certificatesTable,
  employeesTable,
  trainingPlansTable,
  departmentsTable,
} from "@workspace/db";
import {
  ListCertificatesResponse,
  IssueCertificateBody,
  GetCertificateResponse,
  VerifyCertificateResponse,
  ListMyCertificatesResponse,
} from "@workspace/api-zod";
import { audit } from "../lib/audit";

export const publicCertificatesRouter: IRouter = Router();

publicCertificatesRouter.get("/certificates/verify/:code", async (req, res): Promise<void> => {
  const code = String(req.params.code);
  const [row] = await db
    .select(sel)
    .from(certificatesTable)
    .innerJoin(employeesTable, eq(certificatesTable.employeeId, employeesTable.id))
    .innerJoin(trainingPlansTable, eq(certificatesTable.planId, trainingPlansTable.id))
    .leftJoin(departmentsTable, eq(trainingPlansTable.departmentId, departmentsTable.id))
    .where(eq(certificatesTable.qrToken, code));
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(VerifyCertificateResponse.parse(row));
});

const router: IRouter = Router();

const sel = {
  id: certificatesTable.id,
  certificateNumber: certificatesTable.certificateNumber,
  employeeId: certificatesTable.employeeId,
  employeeName: employeesTable.fullName,
  employeeNameAr: employeesTable.fullNameAr,
  planId: certificatesTable.planId,
  planName: trainingPlansTable.name,
  planNameAr: trainingPlansTable.nameAr,
  departmentName: departmentsTable.name,
  trainerName: certificatesTable.trainerName,
  approvedBy: certificatesTable.approvedBy,
  issuedAt: certificatesTable.issuedAt,
  expiresAt: certificatesTable.expiresAt,
  issuedBy: certificatesTable.issuedBy,
  qrToken: certificatesTable.qrToken,
};

router.get("/portal/me/certificates", async (req, res): Promise<void> => {
  const empId = req.user?.employeeId ?? null;
  if (!empId) {
    res.status(403).json({ error: "Not an employee account", code: "NOT_EMPLOYEE" });
    return;
  }
  const rows = await db
    .select(sel)
    .from(certificatesTable)
    .innerJoin(employeesTable, eq(certificatesTable.employeeId, employeesTable.id))
    .innerJoin(trainingPlansTable, eq(certificatesTable.planId, trainingPlansTable.id))
    .leftJoin(departmentsTable, eq(trainingPlansTable.departmentId, departmentsTable.id))
    .where(eq(certificatesTable.employeeId, empId))
    .orderBy(desc(certificatesTable.issuedAt));
  res.json(ListMyCertificatesResponse.parse(rows));
});

router.get("/certificates", async (req, res): Promise<void> => {
  const employeeId = req.query.employeeId ? Number(req.query.employeeId) : undefined;
  const where = employeeId ? eq(certificatesTable.employeeId, employeeId) : undefined;
  const rows = await db
    .select(sel)
    .from(certificatesTable)
    .innerJoin(employeesTable, eq(certificatesTable.employeeId, employeesTable.id))
    .innerJoin(trainingPlansTable, eq(certificatesTable.planId, trainingPlansTable.id))
    .leftJoin(departmentsTable, eq(trainingPlansTable.departmentId, departmentsTable.id))
    .where(where)
    .orderBy(desc(certificatesTable.issuedAt));
  res.json(ListCertificatesResponse.parse(rows));
});

router.post("/certificates", async (req, res): Promise<void> => {
  const p = IssueCertificateBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
  const [plan] = await db.select().from(trainingPlansTable).where(eq(trainingPlansTable.id, p.data.planId));
  if (!plan) { res.status(404).json({ error: "Plan not found" }); return; }
  const certificateNumber = `BL-CERT-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1000).toString().padStart(3, "0")}`;
  const qrToken = crypto.randomBytes(16).toString("hex");
  const issuedAt = new Date();
  const expiresAt = plan.validityMonths
    ? new Date(issuedAt.getFullYear(), issuedAt.getMonth() + plan.validityMonths, issuedAt.getDate())
    : null;
  const [row] = await db.insert(certificatesTable).values({
    certificateNumber,
    employeeId: p.data.employeeId,
    planId: p.data.planId,
    trainerName: p.data.trainerName ?? null,
    approvedBy: p.data.approvedBy ?? null,
    issuedBy: req.user?.fullName ?? "System",
    qrToken,
    issuedAt,
    expiresAt,
  }).returning();
  await audit(req, "certificates", "issue", row.id, null, row);
  res.status(201).json(await fetchCert(row.id));
});

router.get("/certificates/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const row = await fetchCert(id);
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  // Ownership check: Employees may only view their own certificates.
  if (req.user?.role === "Employee" && row.employeeId !== req.user.employeeId) {
    res.status(403).json({ error: "Forbidden" }); return;
  }
  res.json(GetCertificateResponse.parse(row));
});

async function fetchCert(id: number) {
  const [row] = await db
    .select(sel)
    .from(certificatesTable)
    .innerJoin(employeesTable, eq(certificatesTable.employeeId, employeesTable.id))
    .innerJoin(trainingPlansTable, eq(certificatesTable.planId, trainingPlansTable.id))
    .leftJoin(departmentsTable, eq(trainingPlansTable.departmentId, departmentsTable.id))
    .where(eq(certificatesTable.id, id));
  return row ?? null;
}

export default router;
