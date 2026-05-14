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
  trainingVideosTable,
  videoAssignmentsTable,
  sopDocumentsTable,
  sopAcknowledgmentsTable,
  onboardingTemplatesTable,
  authorizedTasksTable,
  knowledgeAssetsTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import crypto from "node:crypto";
import { hashPassword } from "./auth";
import { logger } from "./logger";

const PLATFORM_OWNER_ROLE = "Platform Owner";

/**
 * Ensure exactly one Platform Owner account exists.
 * Credentials come from environment variables:
 *   PLATFORM_OWNER_EMAIL  (default: owner@platform.local)
 *   PLATFORM_OWNER_PASSWORD (required; if missing a strong random one is generated and logged ONCE)
 */
export async function ensurePlatformOwner(): Promise<void> {
  const email = process.env["PLATFORM_OWNER_EMAIL"] || "owner@platform.local";
  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.role, PLATFORM_OWNER_ROLE))
    .limit(1);
  if (existing.length > 0) return;

  let password = process.env["PLATFORM_OWNER_PASSWORD"];
  if (!password) {
    if (process.env["NODE_ENV"] === "production") {
      logger.error(
        "PLATFORM_OWNER_PASSWORD must be set in production. Skipping Platform Owner bootstrap.",
      );
      return;
    }
    password = crypto.randomBytes(18).toString("base64");
    // Write the one-time password to a local-only file outside the log stream.
    // The operator must read it from disk, then set PLATFORM_OWNER_PASSWORD and delete the file.
    try {
      const fs = await import("node:fs");
      const path = await import("node:path");
      const outDir = path.resolve(process.cwd(), ".local");
      fs.mkdirSync(outDir, { recursive: true });
      const outPath = path.join(outDir, "platform-owner-bootstrap.txt");
      fs.writeFileSync(
        outPath,
        `email: ${email}\npassword: ${password}\nGenerated: ${new Date().toISOString()}\nDelete this file after copying the credentials and setting PLATFORM_OWNER_PASSWORD.\n`,
        { mode: 0o600 },
      );
      logger.warn(
        { email, file: outPath },
        "PLATFORM_OWNER_PASSWORD not set — wrote a one-time bootstrap password to disk. Read it, set the env var, then delete the file.",
      );
    } catch (e) {
      logger.error({ err: (e as Error).message }, "Failed to write owner bootstrap file");
      return;
    }
  }
  const hash = await hashPassword(password);
  await db.insert(usersTable).values({
    email,
    passwordHash: hash,
    fullName: "Platform Owner",
    role: PLATFORM_OWNER_ROLE,
    active: true,
  });
  logger.info({ email }, "Platform Owner account ensured");
}

export async function seedIfEmpty(): Promise<void> {
  await ensurePlatformOwner();

  const existing = await db.select().from(usersTable).limit(1);
  if (existing.length > 0) {
    logger.info("Seed skipped: users already exist");
    await seedVideosIfEmpty();
    await seedExtensionsIfEmpty();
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

  // Seed 2 sample Employee Portal accounts for the first two employees
  const empAcc1 = await hashPassword("Employee@12345");
  await db.insert(usersTable).values({
    email: employees[0].email,
    username: "emp001",
    passwordHash: empAcc1,
    fullName: employees[0].fullName,
    role: "Employee",
    active: true,
    employeeId: employees[0].id,
  });
  const empAcc2 = await hashPassword("Employee@12345");
  await db.insert(usersTable).values({
    email: employees[1].email,
    username: "emp002",
    passwordHash: empAcc2,
    fullName: employees[1].fullName,
    role: "Employee",
    active: true,
    employeeId: employees[1].id,
  });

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

  // ===== Training Videos =====
  const videoExamQ1 = [
    { id: 1, text: "What is the first step before specimen collection?", kind: "single", options: ["Label tube", "Verify two patient identifiers", "Wash hands only", "Notify physician"], correctIndex: 1 },
    { id: 2, text: "Where should specimens be labeled?", kind: "single", options: ["At the lab bench", "At the bedside in front of the patient", "After collection in the hallway", "By the receiving clerk"], correctIndex: 1 },
    { id: 3, text: "Which is acceptable as a primary identifier?", kind: "single", options: ["Bed number", "Room number", "Medical record number", "Diagnosis"], correctIndex: 2 },
  ];
  const videoExamQ2 = [
    { id: 1, text: "Correct sequence for donning PPE in BSL-2:", kind: "single", options: ["Gloves first, then gown", "Gown, mask, eye protection, gloves", "Mask only is sufficient", "Eye protection last"], correctIndex: 1 },
    { id: 2, text: "After a BSL-2 spill > 10 mL you must:", kind: "single", options: ["Wipe with paper towel", "Use spill kit and file an incident report", "Leave it to dry", "Call housekeeping only"], correctIndex: 1 },
  ];
  const videoExamQ3 = [
    { id: 1, text: "Westgard 1-3s rule means:", kind: "single", options: ["1 control beyond ±3 SD", "3 controls beyond 1 SD", "1 control beyond ±2 SD three times", "Random pattern"], correctIndex: 0 },
    { id: 2, text: "Action when Levey-Jennings shows a trend of 6 consecutive points on one side of the mean:", kind: "single", options: ["Continue testing", "Investigate systematic error", "Run more controls only", "Reset analyzer without review"], correctIndex: 1 },
  ];

  const videos = await db.insert(trainingVideosTable).values([
    {
      titleEn: "Patient Identification & Specimen Collection",
      titleAr: "التعريف بالمريض وجمع العينات",
      description: "Step-by-step demonstration of the two-identifier rule, bedside labeling, and rejection criteria.",
      googleDriveUrl: "https://drive.google.com/file/d/1A2B3C4D5EFGHIJKLMNOPQRSTUVWXYZ01/view?usp=sharing",
      driveFileId: "1A2B3C4D5EFGHIJKLMNOPQRSTUVWXYZ01",
      departmentId: departments[0].id,
      jobTitleIds: [jobs[0].id, jobs[1].id, jobs[3].id],
      isMandatory: true, durationMinutes: 12,
      startDate: new Date(2026, 4, 1).toISOString().slice(0, 10),
      dueDate: new Date(2026, 5, 1).toISOString().slice(0, 10),
      status: "Published",
      attachments: [{ name: "Specimen Collection SOP.pdf", url: "https://example.com/sop-specimen.pdf" }],
      planId: plans[0].id,
      createdBy: admin.id,
    },
    {
      titleEn: "Biosafety Level 2 & PPE",
      titleAr: "مستوى السلامة الحيوية الثاني ومعدات الوقاية",
      description: "PPE donning/doffing and BSL-2 spill response demonstration.",
      googleDriveUrl: "https://drive.google.com/file/d/1B3C4D5E6FGHIJKLMNOPQRSTUVWXYZAB02/view?usp=sharing",
      driveFileId: "1B3C4D5E6FGHIJKLMNOPQRSTUVWXYZAB02",
      departmentId: departments[1].id,
      jobTitleIds: [jobs[0].id, jobs[2].id, jobs[4].id],
      isMandatory: true, durationMinutes: 18,
      startDate: new Date(2026, 4, 5).toISOString().slice(0, 10),
      dueDate: new Date(2026, 5, 5).toISOString().slice(0, 10),
      status: "Published",
      attachments: [],
      planId: plans[1].id,
      createdBy: admin.id,
    },
    {
      titleEn: "Internal Quality Control — Chemistry Analyzer",
      titleAr: "مراقبة الجودة الداخلية لجهاز الكيمياء",
      description: "Levey-Jennings interpretation and Westgard rules walkthrough.",
      googleDriveUrl: "https://drive.google.com/file/d/1C4D5E6F7GHIJKLMNOPQRSTUVWXYZABCD03/view?usp=sharing",
      driveFileId: "1C4D5E6F7GHIJKLMNOPQRSTUVWXYZABCD03",
      departmentId: departments[2].id,
      jobTitleIds: [jobs[0].id, jobs[1].id],
      isMandatory: false, durationMinutes: 22,
      startDate: new Date(2026, 4, 10).toISOString().slice(0, 10),
      dueDate: new Date(2026, 5, 10).toISOString().slice(0, 10),
      status: "Published",
      attachments: [],
      planId: plans[2].id,
      createdBy: admin.id,
    },
    {
      titleEn: "Document Control Awareness — ISO 15189",
      titleAr: "التوعية بضبط الوثائق ISO 15189",
      description: "Document hierarchy, version control, and review cycles.",
      googleDriveUrl: "https://drive.google.com/file/d/1D5E6F7G8HIJKLMNOPQRSTUVWXYZABCDE04/view?usp=sharing",
      driveFileId: "1D5E6F7G8HIJKLMNOPQRSTUVWXYZABCDE04",
      departmentId: departments[5].id,
      jobTitleIds: [],
      isMandatory: true, durationMinutes: 10,
      startDate: new Date(2026, 4, 15).toISOString().slice(0, 10),
      dueDate: new Date(2026, 5, 15).toISOString().slice(0, 10),
      status: "Draft",
      attachments: [],
      planId: plans[4].id,
      createdBy: admin.id,
    },
  ]).returning();

  // Linked exams (with videoId)
  const linkedExams = await db.insert(examsTable).values([
    { title: "Patient ID & Specimen Collection — Video Quiz", planId: plans[0].id, videoId: videos[0].id, durationMinutes: 10, passingScore: "70", attemptsAllowed: 3, questions: videoExamQ1 },
    { title: "BSL-2 & PPE — Video Quiz", planId: plans[1].id, videoId: videos[1].id, durationMinutes: 10, passingScore: "75", attemptsAllowed: 2, questions: videoExamQ2 },
    { title: "QC Chemistry — Video Quiz", planId: plans[2].id, videoId: videos[2].id, durationMinutes: 10, passingScore: "70", attemptsAllowed: 3, questions: videoExamQ3 },
  ]).returning();

  // Link the admin user to employee 0 so admin sees a "My Videos" list too
  await db.update(usersTable).set({ employeeId: employees[0].id }).where(eq(usersTable.id, admin.id));

  // Assignments
  const today = new Date();
  const inDays = (d: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + d).toISOString().slice(0, 10);
  const ago = (d: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - d).toISOString().slice(0, 10);

  // Video 0: assign to first 6 employees (admin = employees[0])
  await db.insert(videoAssignmentsTable).values(employees.slice(0, 6).map((e, i) => ({
    videoId: videos[0].id,
    employeeId: e.id,
    examId: linkedExams[0].id,
    dueDate: i === 0 ? inDays(14) : (i % 3 === 0 ? ago(2) : inDays(7)),
    maxAttempts: 3,
    viewStatus: i === 1 ? "Completed" : i === 2 ? "Opened" : "NotStarted",
    openCount: i === 1 ? 2 : i === 2 ? 1 : 0,
    firstOpenedAt: i <= 2 ? new Date() : null,
    lastOpenedAt: i <= 2 ? new Date() : null,
    examStatus: i === 1 ? "Passed" : "NotAttempted",
    attemptsUsed: i === 1 ? 1 : 0,
    lastScore: i === 1 ? "92" : null,
    finalStatus: i === 1 ? "Completed" : (i === 2 ? "VideoOpened" : "Pending"),
    completedAt: i === 1 ? new Date() : null,
  } as any)));

  // Video 1: assign to all 12
  await db.insert(videoAssignmentsTable).values(employees.map((e, i) => ({
    videoId: videos[1].id,
    employeeId: e.id,
    examId: linkedExams[1].id,
    dueDate: i % 4 === 0 ? ago(5) : inDays(10),
    maxAttempts: 2,
    viewStatus: i % 5 === 0 ? "NotStarted" : "Opened",
    openCount: i % 5 === 0 ? 0 : 1,
    finalStatus: i % 5 === 0 ? "Pending" : "VideoOpened",
    firstOpenedAt: i % 5 === 0 ? null : new Date(),
    lastOpenedAt: i % 5 === 0 ? null : new Date(),
  } as any)));

  // Video 2: assign to chemistry employees
  await db.insert(videoAssignmentsTable).values([
    { videoId: videos[2].id, employeeId: employees[4].id, examId: linkedExams[2].id, dueDate: inDays(14), maxAttempts: 3, viewStatus: "Opened", openCount: 1, finalStatus: "ExamPending", examStatus: "Failed", attemptsUsed: 1, lastScore: "55", firstOpenedAt: new Date(), lastOpenedAt: new Date() } as any,
    { videoId: videos[2].id, employeeId: employees[5].id, examId: linkedExams[2].id, dueDate: inDays(14), maxAttempts: 3, viewStatus: "NotStarted", openCount: 0, finalStatus: "Pending" } as any,
  ]);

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

export async function seedVideosIfEmpty(): Promise<void> {
  const existing = await db.select().from(trainingVideosTable).limit(1);
  if (existing.length > 0) {
    logger.info("Video seed skipped: training videos already exist");
    return;
  }
  const [admin] = await db.select().from(usersTable).where(eq(usersTable.role, "Super Admin")).limit(1);
  if (!admin) { logger.info("Video seed skipped: no admin user"); return; }
  const departments = await db.select().from(departmentsTable);
  const jobs = await db.select().from(jobTitlesTable);
  const employees = await db.select().from(employeesTable);
  const plans = await db.select().from(trainingPlansTable);
  if (!departments.length || !employees.length || !plans.length) {
    logger.info("Video seed skipped: missing prerequisites");
    return;
  }
  logger.info("Seeding training videos...");

  const dep = (i: number) => departments[i % departments.length].id;
  const plan = (i: number) => plans[i % plans.length].id;
  const job = (i: number) => jobs[i % jobs.length].id;

  const videoExamQ1 = [
    { id: 1, text: "How many identifiers are required before specimen collection?", kind: "single", options: ["One", "Two", "Three", "Four"], correctIndex: 1 },
    { id: 2, text: "When must a sample be rejected?", kind: "single", options: ["No label", "Wrong tube", "Hemolyzed when forbidden", "All of the above"], correctIndex: 3 },
  ];
  const videoExamQ2 = [
    { id: 1, text: "Correct sequence for donning PPE in BSL-2:", kind: "single", options: ["Gloves first", "Gown, mask, eye protection, gloves", "Mask only", "Eye protection last"], correctIndex: 1 },
    { id: 2, text: "After a BSL-2 spill > 10 mL you must:", kind: "single", options: ["Wipe with paper towel", "Use spill kit and file an incident report", "Leave it", "Call housekeeping only"], correctIndex: 1 },
  ];
  const videoExamQ3 = [
    { id: 1, text: "Westgard 1-3s rule means:", kind: "single", options: ["1 control beyond ±3 SD", "3 controls beyond 1 SD", "1 control beyond ±2 SD three times", "Random pattern"], correctIndex: 0 },
    { id: 2, text: "Action when LJ shows 6 consecutive points on one side of mean:", kind: "single", options: ["Continue", "Investigate systematic error", "More controls", "Reset analyzer"], correctIndex: 1 },
  ];

  const today = new Date();
  const inDays = (d: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + d).toISOString().slice(0, 10);
  const ago = (d: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - d).toISOString().slice(0, 10);

  const videos = await db.insert(trainingVideosTable).values([
    {
      titleEn: "Patient Identification & Specimen Collection", titleAr: "التعريف بالمريض وجمع العينات",
      description: "Two-identifier rule, bedside labeling, rejection criteria.",
      googleDriveUrl: "https://drive.google.com/file/d/1A2B3C4D5EFGHIJKLMNOPQRSTUVWXYZ01/view?usp=sharing",
      driveFileId: "1A2B3C4D5EFGHIJKLMNOPQRSTUVWXYZ01",
      departmentId: dep(0), jobTitleIds: [job(0), job(1)],
      isMandatory: true, durationMinutes: 12,
      startDate: ago(5), dueDate: inDays(25), status: "Published",
      attachments: [{ name: "Specimen Collection SOP.pdf", url: "https://example.com/sop-specimen.pdf" }],
      planId: plan(0), createdBy: admin.id,
    },
    {
      titleEn: "Biosafety Level 2 & PPE", titleAr: "مستوى السلامة الحيوية الثاني ومعدات الوقاية",
      description: "PPE donning/doffing and BSL-2 spill response.",
      googleDriveUrl: "https://drive.google.com/file/d/1B3C4D5E6FGHIJKLMNOPQRSTUVWXYZAB02/view?usp=sharing",
      driveFileId: "1B3C4D5E6FGHIJKLMNOPQRSTUVWXYZAB02",
      departmentId: dep(1), jobTitleIds: [job(0), job(2)],
      isMandatory: true, durationMinutes: 18,
      startDate: ago(2), dueDate: inDays(20), status: "Published",
      attachments: [], planId: plan(1), createdBy: admin.id,
    },
    {
      titleEn: "Internal Quality Control — Chemistry Analyzer", titleAr: "مراقبة الجودة الداخلية لجهاز الكيمياء",
      description: "Levey-Jennings interpretation and Westgard rules.",
      googleDriveUrl: "https://drive.google.com/file/d/1C4D5E6F7GHIJKLMNOPQRSTUVWXYZABCD03/view?usp=sharing",
      driveFileId: "1C4D5E6F7GHIJKLMNOPQRSTUVWXYZABCD03",
      departmentId: dep(2), jobTitleIds: [job(0), job(1)],
      isMandatory: false, durationMinutes: 22,
      startDate: ago(1), dueDate: inDays(30), status: "Published",
      attachments: [], planId: plan(2), createdBy: admin.id,
    },
    {
      titleEn: "Document Control Awareness — ISO 15189", titleAr: "التوعية بضبط الوثائق ISO 15189",
      description: "Document hierarchy, version control, review cycles.",
      googleDriveUrl: "https://drive.google.com/file/d/1D5E6F7G8HIJKLMNOPQRSTUVWXYZABCDE04/view?usp=sharing",
      driveFileId: "1D5E6F7G8HIJKLMNOPQRSTUVWXYZABCDE04",
      departmentId: dep(3), jobTitleIds: [],
      isMandatory: true, durationMinutes: 10,
      startDate: inDays(0), dueDate: inDays(45), status: "Draft",
      attachments: [], planId: plan(3), createdBy: admin.id,
    },
  ]).returning();

  const linkedExams = await db.insert(examsTable).values([
    { title: "Patient ID & Specimen Collection — Video Quiz", planId: plan(0), videoId: videos[0].id, durationMinutes: 10, passingScore: "70", attemptsAllowed: 3, questions: videoExamQ1 },
    { title: "BSL-2 & PPE — Video Quiz", planId: plan(1), videoId: videos[1].id, durationMinutes: 10, passingScore: "75", attemptsAllowed: 2, questions: videoExamQ2 },
    { title: "QC Chemistry — Video Quiz", planId: plan(2), videoId: videos[2].id, durationMinutes: 10, passingScore: "70", attemptsAllowed: 3, questions: videoExamQ3 },
  ]).returning();

  // Link admin to first employee so admin sees a "My Videos" list
  if (!admin.employeeId) {
    await db.update(usersTable).set({ employeeId: employees[0].id }).where(eq(usersTable.id, admin.id));
  }

  await db.insert(videoAssignmentsTable).values(employees.slice(0, Math.min(6, employees.length)).map((e, i) => ({
    videoId: videos[0].id, employeeId: e.id, examId: linkedExams[0].id,
    dueDate: i === 0 ? inDays(14) : (i % 3 === 0 ? ago(2) : inDays(7)),
    maxAttempts: 3,
    viewStatus: i === 1 ? "Completed" : i === 2 ? "Opened" : "NotStarted",
    openCount: i === 1 ? 2 : i === 2 ? 1 : 0,
    firstOpenedAt: i <= 2 ? new Date() : null,
    lastOpenedAt: i <= 2 ? new Date() : null,
    examStatus: i === 1 ? "Passed" : "NotAttempted",
    attemptsUsed: i === 1 ? 1 : 0,
    lastScore: i === 1 ? "92" : null,
    finalStatus: i === 1 ? "Completed" : (i === 2 ? "VideoOpened" : "Pending"),
    completedAt: i === 1 ? new Date() : null,
  } as any)));

  await db.insert(videoAssignmentsTable).values(employees.map((e, i) => ({
    videoId: videos[1].id, employeeId: e.id, examId: linkedExams[1].id,
    dueDate: i % 4 === 0 ? ago(5) : inDays(10), maxAttempts: 2,
    viewStatus: i % 5 === 0 ? "NotStarted" : "Opened",
    openCount: i % 5 === 0 ? 0 : 1,
    finalStatus: i % 5 === 0 ? "Pending" : "VideoOpened",
    firstOpenedAt: i % 5 === 0 ? null : new Date(),
    lastOpenedAt: i % 5 === 0 ? null : new Date(),
  } as any)));

  if (employees.length >= 6) {
    await db.insert(videoAssignmentsTable).values([
      { videoId: videos[2].id, employeeId: employees[4].id, examId: linkedExams[2].id, dueDate: inDays(14), maxAttempts: 3, viewStatus: "Opened", openCount: 1, finalStatus: "ExamPending", examStatus: "Failed", attemptsUsed: 1, lastScore: "55", firstOpenedAt: new Date(), lastOpenedAt: new Date() } as any,
      { videoId: videos[2].id, employeeId: employees[5].id, examId: linkedExams[2].id, dueDate: inDays(14), maxAttempts: 3, viewStatus: "NotStarted", openCount: 0, finalStatus: "Pending" } as any,
    ]);
  }
  logger.info("Video seed complete.");
}

export async function seedExtensionsIfEmpty(): Promise<void> {
  const existingSops = await db.select().from(sopDocumentsTable).limit(1);
  if (existingSops.length > 0) { logger.info("Extensions seed skipped"); return; }

  const employees = await db.select().from(employeesTable);
  const departments = await db.select().from(departmentsTable);
  const jobs = await db.select().from(jobTitlesTable);
  const plans = await db.select().from(trainingPlansTable);
  if (employees.length === 0) { logger.info("Extensions seed skipped: no employees"); return; }

  // SOP Documents
  const sops = await db.insert(sopDocumentsTable).values([
    {
      documentNumber: "SOP-HEM-001", titleEn: "Hematology — CBC Analyzer Operation",
      titleAr: "تشغيل جهاز تعداد الدم الكامل", version: "2.1",
      approvedDate: "2025-09-01", effectiveDate: "2025-09-15", nextReviewDate: "2026-09-15",
      departmentId: departments[0]?.id ?? null, jobTitleIds: [jobs[0]?.id, jobs[1]?.id].filter(Boolean) as number[],
      ownerName: "Dr. Khalid Al-Otaibi", fileUrl: "https://example.com/sop-cbc.pdf",
      status: "Active", signatureRequired: true, examRequired: true, retrainOnNewVersion: true,
    },
    {
      documentNumber: "SOP-MIC-014", titleEn: "Microbiology — Blood Culture Processing",
      titleAr: "معالجة زراعة الدم", version: "1.3",
      approvedDate: "2025-10-10", effectiveDate: "2025-10-20", nextReviewDate: "2027-10-20",
      departmentId: departments[1]?.id ?? null, jobTitleIds: [],
      ownerName: "Dr. Layla Al-Hamdan", fileUrl: "https://example.com/sop-blood-culture.pdf",
      status: "Active", signatureRequired: true, examRequired: false, retrainOnNewVersion: true,
    },
    {
      documentNumber: "POL-QMS-001", titleEn: "Quality Management Policy — ISO 15189",
      titleAr: "سياسة إدارة الجودة - ISO 15189", version: "3.0",
      approvedDate: "2025-06-01", effectiveDate: "2025-06-30", nextReviewDate: "2027-06-30",
      departmentId: departments[5]?.id ?? null, jobTitleIds: [],
      ownerName: "Dr. Layla Al-Hamdan", fileUrl: "https://example.com/qms-policy.pdf",
      status: "Active", signatureRequired: true, examRequired: false, retrainOnNewVersion: true,
    },
  ]).returning();

  // Pending acknowledgments for first 5 employees, mix Pending/Signed
  for (const sop of sops) {
    for (let i = 0; i < Math.min(6, employees.length); i++) {
      await db.insert(sopAcknowledgmentsTable).values({
        sopId: sop.id, employeeId: employees[i].id,
        versionAcknowledged: sop.version,
        signatureName: i % 2 === 0 ? employees[i].fullName : "",
        status: i % 2 === 0 ? "Signed" : "Pending",
        signedAt: i % 2 === 0 ? new Date() : null,
      });
    }
  }

  // Onboarding template
  await db.insert(onboardingTemplatesTable).values([{
    nameEn: "Lab Technologist Onboarding (90 days)",
    nameAr: "برنامج تأهيل أخصائي المختبر (90 يوماً)",
    departmentId: null, jobTitleId: jobs[0]?.id ?? null,
    items: [
      { titleEn: "Watch Lab Safety induction video", titleAr: "مشاهدة فيديو السلامة", kind: "Video", mandatory: true, days: 1 },
      { titleEn: "Sign QMS Policy", titleAr: "توقيع سياسة الجودة", kind: "SOP", mandatory: true, days: 3 },
      { titleEn: "Read Patient Identification SOP", titleAr: "قراءة SOP التعريف بالمريض", kind: "SOP", mandatory: true, days: 7 },
      { titleEn: "Pass induction exam", titleAr: "اجتياز اختبار التأهيل", kind: "Exam", mandatory: true, days: 14 },
      { titleEn: "Direct observation by supervisor", titleAr: "ملاحظة مباشرة من المشرف", kind: "Competency", mandatory: true, days: 30 },
      { titleEn: "Final approval by Quality Manager", titleAr: "اعتماد نهائي من مدير الجودة", kind: "Approval", mandatory: true, days: 60 },
    ],
    active: true,
  }]);

  // Authorized Tasks
  if (plans.length >= 4) {
    await db.insert(authorizedTasksTable).values([
      {
        nameEn: "Operate CBC Analyzer", nameAr: "تشغيل جهاز CBC",
        departmentId: departments[0]?.id ?? null, jobTitleIds: [jobs[0]?.id].filter(Boolean) as number[],
        riskLevel: "High", requiredPlanIds: [plans[0].id], requiredCompetencyPlanIds: [plans[0].id],
        description: "Authorized to operate the CBC analyzer independently.",
      },
      {
        nameEn: "Perform ABO/Rh Cross-match", nameAr: "إجراء التطابق ABO/Rh",
        departmentId: departments[4]?.id ?? null, jobTitleIds: [],
        riskLevel: "Critical", requiredPlanIds: [plans[3].id], requiredCompetencyPlanIds: [plans[3].id],
        description: "Cross-matching for blood transfusion.",
      },
      {
        nameEn: "Phlebotomy", nameAr: "سحب الدم",
        departmentId: null, jobTitleIds: [jobs[3]?.id].filter(Boolean) as number[],
        riskLevel: "Medium", requiredPlanIds: [plans[0].id], requiredCompetencyPlanIds: [],
        description: "Adult and pediatric phlebotomy.",
      },
    ]);
  }

  // Knowledge Library
  await db.insert(knowledgeAssetsTable).values([
    {
      titleEn: "Levey-Jennings Charts Reference Card",
      titleAr: "بطاقة مرجعية لمخططات Levey-Jennings",
      assetType: "PDF", version: "1.0",
      departmentId: departments[2]?.id ?? null, jobTitleIds: [],
      ownerName: "Dr. Maha Al-Rasheed", status: "Active",
      fileUrl: "https://example.com/levey-jennings.pdf",
      isMandatory: false, signatureRequired: false, examRequired: false,
      linkedPlanIds: plans[2] ? [plans[2].id] : [],
    },
    {
      titleEn: "PPE Donning/Doffing Visual Guide",
      titleAr: "دليل ارتداء وخلع معدات الوقاية الشخصية",
      assetType: "PowerPoint", version: "2.0",
      departmentId: departments[1]?.id ?? null, jobTitleIds: [],
      ownerName: "Quality Office", status: "Active",
      fileUrl: "https://example.com/ppe-guide.pptx",
      isMandatory: true, signatureRequired: false, examRequired: false,
      linkedPlanIds: plans[1] ? [plans[1].id] : [],
    },
  ]);

  logger.info("Extensions seed complete.");
}
