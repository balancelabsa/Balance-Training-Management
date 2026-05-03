import React from "react";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { PageHeader } from "@/components/PageHeader";
import { StatCard } from "@/components/StatCard";
import { useT } from "@/lib/i18n";
import { Users, BookOpen, AlertTriangle, ShieldCheck, CheckCircle2, Award } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const t = useT();
  const { data: stats, isLoading } = useGetDashboardStats();

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.dashboard" />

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
            description={`${stats.notCompletedEmployees} pending`}
          />
          <StatCard
            title="Competencies"
            value={stats.completedExams}
            icon={ShieldCheck}
            description={`${stats.expiredCompetencies} expired`}
          />
          <StatCard
            title="Certificates"
            value={stats.issuedCertificates}
            icon={Award}
            description="Issued this month"
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border rounded-lg p-6">
          <h3 className="font-semibold mb-4">Department Compliance</h3>
          <div className="h-64 flex items-center justify-center text-muted-foreground">
            Chart Placeholder
          </div>
        </div>
        <div className="bg-card border rounded-lg p-6">
          <h3 className="font-semibold mb-4">Competency Status</h3>
          <div className="h-64 flex items-center justify-center text-muted-foreground">
            Chart Placeholder
          </div>
        </div>
      </div>
    </div>
  );
}
