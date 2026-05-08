import React from "react";
import { useGetDashboardStats, useGetVideoDashboardStats } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Video as VideoIcon, AlertTriangle as AlertIcon, PlayCircle as PlayIcon } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { StatCard } from "@/components/StatCard";
import { useT } from "@/lib/i18n";
import { Users, BookOpen, AlertTriangle, ShieldCheck, CheckCircle2, Award } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

function DashTile({ label, value, accent, icon: Icon }: { label: string; value: any; accent?: string; icon?: any }) {
  return (
    <div className="border rounded-md p-3">
      <div className="text-xs text-muted-foreground flex items-center gap-1">{Icon ? <Icon className="w-3 h-3" /> : null}{label}</div>
      <div className={`text-xl font-bold mt-1 ${accent ?? ""}`}>{value}</div>
    </div>
  );
}

export default function Dashboard() {
  const t = useT();
  const { data: stats, isLoading } = useGetDashboardStats();
  const { data: vstats } = useGetVideoDashboardStats();

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.dashboard" descriptionKey="dashboard.subtitle" hideBreadcrumb />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : stats ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title={t("dashboard.totalEmployees")}
            value={stats.totalEmployees}
            icon={Users}
          />
          <StatCard
            title={t("dashboard.trained")}
            value={stats.trainedEmployees}
            icon={BookOpen}
            description={`${stats.notCompletedEmployees} ${t("dashboard.pendingShort")}`}
          />
          <StatCard
            title={t("dashboard.competencies")}
            value={stats.completedExams}
            icon={ShieldCheck}
            description={`${stats.expiredCompetencies} ${t("dashboard.expired")}`}
          />
          <StatCard
            title={t("dashboard.certificates")}
            value={stats.issuedCertificates}
            icon={Award}
            description={t("dashboard.issuedThisMonth")}
          />
        </div>
      ) : null}

      {vstats && (
        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2"><VideoIcon className="w-5 h-5" /> {t("nav.videoLibrary")}</h3>
            <Link href="/video-compliance" className="text-sm text-primary hover:underline">{t("nav.videoCompliance")} →</Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            <DashTile label={t("compliance.published")} value={vstats.publishedVideos} />
            <DashTile label={t("compliance.assigned")} value={vstats.assigned} />
            <DashTile label={t("compliance.notStarted")} value={vstats.notStarted} />
            <DashTile label={t("compliance.openedNoExam")} value={vstats.openedNoExam} />
            <DashTile label={t("compliance.examsRemaining")} value={vstats.examsRemaining} />
            <DashTile label={t("compliance.overdue")} value={vstats.overdue} accent="text-destructive" icon={AlertIcon} />
            <DashTile label={t("compliance.passRate")} value={`${vstats.passRate}%`} accent="text-emerald-600" icon={PlayIcon} />
          </div>
          {(vstats.topDelayedDepartment || vstats.mostIgnoredVideo) && (
            <div className="text-xs text-muted-foreground mt-3 flex flex-wrap gap-x-6 gap-y-1">
              {vstats.topDelayedDepartment && <span>{t("dashboard.topDelayedDept")}: <b>{vstats.topDelayedDepartment}</b></span>}
              {vstats.mostIgnoredVideo && <span>{t("dashboard.mostIgnoredVideo")}: <b>{vstats.mostIgnoredVideo}</b></span>}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border rounded-lg p-6">
          <h3 className="font-semibold mb-4">{t("dashboard.deptCompliance")}</h3>
          <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
            {t("dashboard.noChartData")}
          </div>
        </div>
        <div className="bg-card border rounded-lg p-6">
          <h3 className="font-semibold mb-4">{t("dashboard.competencyStatus")}</h3>
          <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
            {t("dashboard.noChartData")}
          </div>
        </div>
      </div>
    </div>
  );
}
