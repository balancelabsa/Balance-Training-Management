import { useT } from "./i18n";

const STATUS: Record<string, string> = {
  Active: "status.active",
  Inactive: "status.inactive",
  ACTIVE: "status.active",
  INACTIVE: "status.inactive",
  ON_LEAVE: "status.onLeave",
  Pending: "status.pending",
  Approved: "status.approved",
  Rejected: "status.rejected",
  Completed: "status.completed",
  Scheduled: "status.scheduled",
  "In Progress": "status.inProgress",
  Cancelled: "status.cancelled",
  Draft: "status.draft",
  Published: "status.published",
  Archived: "status.archived",
  Passed: "status.passed",
  Failed: "status.failed",
  Expired: "status.expired",
  Suspended: "status.suspended",
  NotStarted: "status.notStarted",
  "Not Started": "status.notStarted",
  InProgress: "status.inProgress",
  Watched: "status.watched",
  NotAttempted: "status.notAttempted",
  "Opened — No Exam": "status.openedNoExam",
  Pass: "result.pass",
  Fail: "result.fail",
  Conditional: "result.conditional",
  Competent: "result.competent",
  "Not Competent": "result.notCompetent",
  Met: "result.met",
  "Not Met": "result.notMet",
  Partial: "result.partial",
};

const RISK: Record<string, string> = {
  Critical: "risk.critical",
  High: "risk.high",
  Medium: "risk.medium",
  Low: "risk.low",
  Med: "risk.medium",
};

const TYPE: Record<string, string> = {
  Initial: "trainingType.initial",
  Refresher: "trainingType.refresher",
  Corrective: "trainingType.corrective",
  Onboarding: "trainingType.onboarding",
  Mandatory: "trainingType.mandatory",
  Optional: "trainingType.optional",
};

const METHOD: Record<string, string> = {
  "Direct Observation": "method.directObservation",
  "Written Test": "method.writtenTest",
  "Practical Demonstration": "method.practicalDemonstration",
  "Case Study": "method.caseStudy",
  "Blind Sample": "method.blindSample",
};

export function useStatusLabel() {
  const t = useT();
  return (s?: string | null) => (s ? (STATUS[s] ? t(STATUS[s]) : s) : "—");
}

export function useRiskLabel() {
  const t = useT();
  return (r?: string | null) => (r ? (RISK[r] ? t(RISK[r]) : r) : "—");
}

export function useTrainingTypeLabel() {
  const t = useT();
  return (s?: string | null) => (s ? (TYPE[s] ? t(TYPE[s]) : s) : "—");
}

export function useMethodLabel() {
  const t = useT();
  return (m?: string | null) => (m ? (METHOD[m] ? t(METHOD[m]) : m) : "—");
}

export function useGapLabel() {
  const t = useT();
  const kindMap: Record<string, string> = {
    VideoNotStarted: "gap.kind.videoNotStarted",
    VideoNotStartedOverdue: "gap.kind.videoNotStartedOverdue",
    VideoNoExam: "gap.kind.videoNoExam",
    VIDEONOEXAM: "gap.kind.videoNoExam",
    ExamAttemptsExhausted: "gap.kind.examAttemptsExhausted",
    EXAMPENDING: "gap.kind.examPending",
    CompetencyExpired: "gap.kind.competencyExpired",
    CompetencyExpiring30: "gap.kind.competencyExpiring30",
    CompetencyExpiring60: "gap.kind.competencyExpiring60",
    CompetencyPendingApproval: "gap.kind.competencyPendingApproval",
    MandatoryNotCompleted: "gap.kind.mandatoryNotCompleted",
    SOP_NOT_ACKNOWLEDGED: "gap.kind.sopNotAcknowledged",
  };
  const detailMap: Record<string, string> = {
    "videoNotStartedOverdue": "gap.detail.videoNotStartedOverdue",
    "videoNotStarted": "gap.detail.videoNotStarted",
    "videoNoExam": "gap.detail.videoNoExam",
    "examFailed": "gap.detail.examFailed",
    "competencyExpired": "gap.detail.competencyExpired",
    "competencyExpiring": "gap.detail.competencyExpiring",
    "competencyPendingApproval": "gap.detail.competencyPendingApproval",
    "mandatoryNotCompleted": "gap.detail.mandatoryNotCompleted",
  };
  const recoMap: Record<string, string> = {
    "reminderEscalate": "gap.reco.reminderEscalate",
    "reminder": "gap.reco.reminder",
    "examReminder": "gap.reco.examReminder",
    "resetAttempts": "gap.reco.resetAttempts",
    "scheduleReassessmentNow": "gap.reco.scheduleReassessmentNow",
    "scheduleReassessment30": "gap.reco.scheduleReassessment30",
    "planReassessment": "gap.reco.planReassessment",
    "escalateSupervisor": "gap.reco.escalateSupervisor",
    "suspendAndAssign": "gap.reco.suspendAndAssign",
    "assignTraining": "gap.reco.assignTraining",
  };
  const sub = (template: string, params?: Record<string, any>) => {
    if (!params) return template;
    return template.replace(/\{\{(\w+)\}\}/g, (_, k) => String(params[k] ?? ""));
  };
  return {
    kind: (k?: string | null) => (k ? (kindMap[k] ? t(kindMap[k]) : k) : "—"),
    detail: (g: { detailKey?: string | null; detailParams?: Record<string, any> | null; detail?: string | null }) =>
      g.detailKey && detailMap[g.detailKey] ? sub(t(detailMap[g.detailKey]), g.detailParams ?? undefined) : (g.detail ?? ""),
    recommendation: (g: { recommendationKey?: string | null; recommendation?: string | null }) =>
      g.recommendationKey && recoMap[g.recommendationKey] ? t(recoMap[g.recommendationKey]) : (g.recommendation ?? ""),
  };
}
