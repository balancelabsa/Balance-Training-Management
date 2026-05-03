import {
  db,
  usersTable,
  departmentsTable,
  branchesTable,
  jobTitlesTable,
  employeesTable,
  trainingPlansTable,
  trainingSessionsTable,
  examsTable,
  examAttemptsTable,
  competenciesTable,
  certificatesTable,
  notificationsTable,
  settingsTable,
  auditLogsTable,
} from "@workspace/db";
import crypto from "node:crypto";
import { hashPassword } from "./auth";
import { logger } from "./logger";

export async function seedIfEmpty(): Promise<void> {
  const existing = await db.select().from(usersTable).limit(1);
  if (existing.length > 0) {
    logger.info("Seed skipped: users already exist");
    return;
  }
  logger.info("Seeding initial data...");

  await db.insert(settingsTable).values({ id: 1 }).onConflictDoNothing();

  const adminHash = await hashPassword("Admin@12345");
  const [admin] = await db.insert(usersTable).values({
    email: "admin@balancelab.sa",
    passwordHash: adminHash,
    fullName: "System Administrator",
    role: "Super Admin",
    active: true,
  }).returning();

  const qmHash = await hashPassword("Quality@12345");
  await db.insert(usersTable).values({
    email: "quality@balancelab.sa",
    passwordHash: qmHash,
    fullName: "Layla Al-Hamdan",
    role: "Quality Manager",
    active: true,
  });

  const trainerHash = await hashPassword("Trainer@12345");
  await db.insert(usersTable).values({
    email: "trainer@balancelab.sa",
    passwordHash: trainerHash,
    fullName: "Khalid Al-Otaibi",
    role: "Trainer",
    active: true,
  });

  const departments = await db.insert(departmentsTable).values([
    { name: "Hematology", nameAr: "أمراض الدم" },
    { name: "Microbiology", nameAr: "الأحياء الدقيقة" },
    { name: "Chemistry", nameAr: "الكيمياء الحيوية" },
    { name: "Histopathology", nameAr: "علم الأنسجة" },
    { name: "Blood Bank", nameAr: "بنك الدم" },
    { name: "Quality & Safety", nameAr: "الجودة والسلامة" },
  ]).returning();

  const branches = await db.insert(branchesTable).values([
    { name: "Riyadh Main", nameAr: "الرياض الرئيسي" },
    { name: "Jeddah", nameAr: "جدة" },
    { name: "Dammam", nameAr: "الدمام" },
  ]).returning();

  const jobs = await db.insert(jobTitlesTable).values([
    { name: "Medical Lab Technologist", nameAr: "أخصائي مختبرات طبية" },
    { name: "Senior Lab Technologist", nameAr: "أخصائي مختبرات أول" },
    { name: "Lab Supervisor", nameAr: "مشرف مختبر" },
    { name: "Phlebotomist", nameAr: "فني سحب عينات" },
    { name: "Quality Officer", nameAr: "مسؤول جودة" },
  ]).returning();

  const empSeed = [
    { en: "Ahmed Al-Saeed", ar: "أحمد السعيد", dept: 0, job: 0 },
    { en: "Fatimah Al-Qahtani", ar: "فاطمة القحطاني", dept: 0, job: 1 },
    { en: "Mohammed Al-Harbi", ar: "محمد الحربي", dept: 1, job: 0 },
    { en: "Norah Al-Subaie", ar: "نورة السبيعي", dept: 1, job: 2 },
    { en: "Saud Al-Dossari", ar: "سعود الدوسري", dept: 2, job: 0 },
    { en: "Reem Al-Mutairi", ar: "ريم المطيري", dept: 2, job: 1 },
    { en: "Yousef Al-Ghamdi", ar: "يوسف الغامدي", dept: 3, job: 0 },
    { en: "Sara Al-Zahrani", ar: "سارة الزهراني", dept: 3, job: 4 },
    { en: "Abdullah Al-Anazi", ar: "عبدالله العنزي", dept: 4, job: 0 },
    { en: "Hessa Al-Shammari", ar: "حصة الشمري", dept: 4, job: 3 },
    { en: "Talal Al-Otaibi", ar: "طلال العتيبي", dept: 5, job: 4 },
    { en: "Maha Al-Rasheed", ar: "مها الرشيد", dept: 5, job: 2 },
  ];
  const employees = [];
  for (let i = 0; i < empSeed.length; i++) {
    const e = empSeed[i];
    const [row] = await db.insert(employeesTable).values({
      employeeNumber: `BL-${(1000 + i).toString()}`,
      fullName: e.en,
      fullNameAr: e.ar,
      email: `${e.en.toLowerCase().replace(/[^a-z]+/g, ".")}@balancelab.sa`,
      phone: `+9665${(50000000 + i * 12345).toString().slice(0, 8)}`,
      departmentId: departments[e.dept].id,
      jobTitleId: jobs[e.job].id,
      branchId: branches[i % branches.length].id,
      hireDate: new Date(2022 + (i % 3), i % 12, 1 + (i % 27)).toISOString().slice(0, 10),
      status: "Active",
      qualifications: "BSc Medical Lab Sciences",
      licenses: "SCFHS Registered",
    }).returning();
    employees.push(row);
  }

  const plans = await db.insert(trainingPlansTable).values([
    {
      name: "Patient Identification & Specimen Collection",
      nameAr: "التعريف بالمريض وجمع العينات",
      trainingType: "Mandatory",
      departmentId: departments[0].id,
      isMandatory: true, validityMonths: 12, requiresExam: true, requiresCompetency: true, issuesCertificate: true,
      startDate: new Date(2026, 0, 15).toISOString().slice(0, 10),
      endDate: new Date(2026, 1, 15).toISOString().slice(0, 10),
      status: "Active",
      description: "Core CBAHI requirement covering patient identification, sample labeling, and chain of custody.",
      learningOutcomes: "Identify patients using two identifiers; label specimens correctly; document rejection criteria.",
      targetEmployeeIds: employees.slice(0, 8).map((e) => e.id),
    },
    {
      name: "Biosafety Level 2 & PPE",
      nameAr: "مستوى السلامة الحيوية الثاني ومعدات الوقاية",
      trainingType: "Mandatory",
      departmentId: departments[1].id,
      isMandatory: true, validityMonths: 12, requiresExam: true, requiresCompetency: true, issuesCertificate: true,
      startDate: new Date(2026, 1, 1).toISOString().slice(0, 10),
      endDate: new Date(2026, 2, 1).toISOString().slice(0, 10),
      status: "Active",
      description: "BSL-2 handling, donning and doffing of PPE, spill response.",
      learningOutcomes: "Demonstrate proper PPE use; respond to BSL-2 spills.",
      targetEmployeeIds: employees.map((e) => e.id),
    },
    {
      name: "Internal Quality Control — Chemistry Analyzer",
      nameAr: "مراقبة الجودة الداخلية لجهاز الكيمياء",
      trainingType: "Technical",
      departmentId: departments[2].id,
      isMandatory: false, validityMonths: 24, requiresExam: true, requiresCompetency: true, issuesCertificate: true,
      startDate: new Date(2026, 2, 10).toISOString().slice(0, 10),
      endDate: new Date(2026, 3, 10).toISOString().slice(0, 10),
      status: "Active",
      description: "Levey-Jennings, Westgard rules, and corrective action.",
      learningOutcomes: "Interpret QC charts and apply Westgard rules.",
      targetEmployeeIds: [employees[4].id, employees[5].id],
    },
    {
      name: "Blood Bank — ABO/Rh Typing",
      nameAr: "تحديد فصائل الدم ABO/Rh",
      trainingType: "Technical",
      departmentId: departments[4].id,
      isMandatory: true, validityMonths: 12, requiresExam: true, requiresCompetency: true, issuesCertificate: true,
      startDate: new Date(2026, 3, 1).toISOString().slice(0, 10),
      endDate: new Date(2026, 4, 1).toISOString().slice(0, 10),
      status: "Active",
      description: "Forward and reverse typing; cross-matching.",
      learningOutcomes: "Perform ABO/Rh typing with full documentation.",
      targetEmployeeIds: [employees[8].id, employees[9].id],
    },
    {
      name: "ISO 15189 Document Control Awareness",
      nameAr: "التوعية بضبط الوثائق ISO 15189",
      trainingType: "Quality",
      departmentId: departments[5].id,
      isMandatory: true, validityMonths: 24, requiresExam: false, requiresCompetency: false, issuesCertificate: true,
      startDate: new Date(2026, 4, 5).toISOString().slice(0, 10),
      endDate: new Date(2026, 5, 5).toISOString().slice(0, 10),
      status: "Active",
      description: "Document hierarchy, version control, and review cycles.",
      targetEmployeeIds: employees.map((e) => e.id),
    },
  ]).returning();

  const sessions = await db.insert(trainingSessionsTable).values([
    {
      planId: plans[0].id, trainerName: "Dr. Khalid Al-Otaibi",
      sessionDate: new Date(2026, 4, 12, 9, 0),
      location: "Training Room A — Riyadh Main",
      status: "Scheduled",
    },
    {
      planId: plans[1].id, trainerName: "Dr. Layla Al-Hamdan",
      sessionDate: new Date(2026, 4, 18, 13, 0),
      location: "Auditorium — Riyadh Main",
      status: "Scheduled",
    },
    {
      planId: plans[2].id, trainerName: "Dr. Maha Al-Rasheed",
      sessionDate: new Date(2026, 3, 5, 10, 0),
      location: "Chemistry Lab — Jeddah",
      status: "Completed",
    },
  ]).returning();

  const exam1Q = [
    { id: 1, text: "How many patient identifiers are required before specimen collection?", kind: "single", options: ["1", "2", "3", "4"], correctIndex: 1 },
    { id: 2, text: "Which is acceptable as a primary identifier?", kind: "single", options: ["Room number", "Bed number", "Medical record number", "Diagnosis"], correctIndex: 2 },
    { id: 3, text: "Specimens must be labeled:", kind: "single", options: ["After leaving the room", "At the bedside in front of the patient", "At the lab", "By the receiving nurse"], correctIndex: 1 },
    { id: 4, text: "A mislabeled critical specimen should be:", kind: "single", options: ["Relabeled and processed", "Rejected with documented incident", "Processed if urgent", "Sent to another lab"], correctIndex: 1 },
  ];
  const exam2Q = [
    { id: 1, text: "Correct order for donning PPE in BSL-2:", kind: "single", options: ["Gloves, gown, mask, eye protection", "Gown, mask, eye protection, gloves", "Mask, gloves, gown, eye protection", "Eye protection, gloves, mask, gown"], correctIndex: 1 },
    { id: 2, text: "Spills > 10 mL of infectious material require:", kind: "single", options: ["Paper towel cleanup", "Standard disinfection", "Spill kit and incident report", "Ignore if dry"], correctIndex: 2 },
    { id: 3, text: "Hand hygiene is required:", kind: "single", options: ["Only after gloves", "Only between patients", "Before and after every patient/procedure", "Only at end of shift"], correctIndex: 2 },
  ];

  const [exam1, exam2] = await db.insert(examsTable).values([
    { title: "Patient ID & Specimen Collection — Final", planId: plans[0].id, durationMinutes: 30, passingScore: "70", attemptsAllowed: 3, questions: exam1Q },
    { title: "BSL-2 & PPE — Knowledge Check", planId: plans[1].id, durationMinutes: 25, passingScore: "75", attemptsAllowed: 2, questions: exam2Q },
  ]).returning();

  // Seed exam attempts
  await db.insert(examAttemptsTable).values([
    { examId: exam1.id, employeeId: employees[0].id, score: "85", passed: true, answers: [], startedAt: new Date(2026, 3, 20, 9, 0), finishedAt: new Date(2026, 3, 20, 9, 25) },
    { examId: exam1.id, employeeId: employees[1].id, score: "92", passed: true, answers: [], startedAt: new Date(2026, 3, 21, 9, 0), finishedAt: new Date(2026, 3, 21, 9, 22) },
    { examId: exam1.id, employeeId: employees[2].id, score: "60", passed: false, answers: [], startedAt: new Date(2026, 3, 21, 10, 0), finishedAt: new Date(2026, 3, 21, 10, 28) },
    { examId: exam2.id, employeeId: employees[3].id, score: "88", passed: true, answers: [], startedAt: new Date(2026, 3, 25, 14, 0), finishedAt: new Date(2026, 3, 25, 14, 20) },
    { examId: exam2.id, employeeId: employees[4].id, score: "78", passed: true, answers: [], startedAt: new Date(2026, 3, 25, 14, 30), finishedAt: new Date(2026, 3, 25, 14, 50) },
  ]);

  // Competencies
  await db.insert(competenciesTable).values([
    {
      employeeId: employees[0].id, planId: plans[0].id,
      assessorName: "Dr. Khalid Al-Otaibi", method: "Direct Observation",
      overallResult: "Competent", status: "Approved",
      assessmentDate: new Date(2026, 3, 22).toISOString().slice(0, 10),
      nextAssessmentDate: new Date(2027, 3, 22).toISOString().slice(0, 10),
      criteria: [
        { name: "Verifies two patient identifiers", result: "Pass" },
        { name: "Labels specimens at bedside", result: "Pass" },
        { name: "Documents rejection criteria", result: "Pass" },
      ],
      notes: "Demonstrated all required steps without prompting.",
    },
    {
      employeeId: employees[1].id, planId: plans[0].id,
      assessorName: "Dr. Khalid Al-Otaibi", method: "Direct Observation",
      overallResult: "Competent", status: "Approved",
      assessmentDate: new Date(2026, 3, 23).toISOString().slice(0, 10),
      nextAssessmentDate: new Date(2026, 5, 30).toISOString().slice(0, 10),
      criteria: [
        { name: "Verifies two patient identifiers", result: "Pass" },
        { name: "Labels specimens at bedside", result: "Pass" },
        { name: "Documents rejection criteria", result: "Pass" },
      ],
    },
    {
      employeeId: employees[2].id, planId: plans[0].id,
      assessorName: "Dr. Layla Al-Hamdan", method: "Written + Observation",
      overallResult: "Needs Improvement", status: "Pending",
      assessmentDate: new Date(2026, 3, 24).toISOString().slice(0, 10),
      nextAssessmentDate: new Date(2026, 4, 24).toISOString().slice(0, 10),
      criteria: [
        { name: "Verifies two patient identifiers", result: "Pass" },
        { name: "Labels specimens at bedside", result: "Needs Improvement" },
        { name: "Documents rejection criteria", result: "Fail" },
      ],
      actionPlan: "Re-train on rejection criteria; reassess in 4 weeks.",
    },
    {
      employeeId: employees[8].id, planId: plans[3].id,
      assessorName: "Dr. Maha Al-Rasheed", method: "Direct Observation",
      overallResult: "Competent", status: "Approved",
      assessmentDate: new Date(2026, 2, 15).toISOString().slice(0, 10),
      nextAssessmentDate: new Date(2026, 5, 15).toISOString().slice(0, 10),
      criteria: [
        { name: "Performs forward typing correctly", result: "Pass" },
        { name: "Performs reverse typing correctly", result: "Pass" },
        { name: "Documents discrepancies", result: "Pass" },
      ],
    },
  ]);

  // Certificates
  for (const empIdx of [0, 1, 3, 8]) {
    const planIdx = empIdx === 8 ? 3 : 0;
    await db.insert(certificatesTable).values({
      certificateNumber: `BL-CERT-${Date.now().toString(36).toUpperCase()}-${empIdx}`,
      employeeId: employees[empIdx].id,
      planId: plans[planIdx].id,
      trainerName: "Dr. Khalid Al-Otaibi",
      approvedBy: "Dr. Layla Al-Hamdan",
      issuedBy: "System Administrator",
      qrToken: crypto.randomBytes(16).toString("hex"),
      issuedAt: new Date(2026, 3, 25),
      expiresAt: new Date(2027, 3, 25),
    });
    await new Promise((r) => setTimeout(r, 5));
  }

  // Notifications
  await db.insert(notificationsTable).values([
    { kind: "competency_expiring", title: "Competency assessment due", body: "Fatimah Al-Qahtani — next assessment in 30 days", read: false, link: "/competencies" },
    { kind: "training_scheduled", title: "New training scheduled", body: "Patient Identification training on May 12", read: false, link: "/training-sessions" },
    { kind: "certificate_issued", title: "Certificate issued", body: "Ahmed Al-Saeed received Patient Identification certificate", read: true, link: "/certificates" },
  ]);

  await db.insert(auditLogsTable).values([
    { userId: admin.id, userName: admin.fullName, action: "seed", module: "system", newData: JSON.stringify({ ok: true }) },
  ]);

  logger.info("Seed complete.");
}
