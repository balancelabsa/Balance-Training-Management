import React from "react";
import { useGetPortalDashboard } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";
import { useT } from "@/lib/i18n";
import { PlayCircle, CheckCircle2, Award, Bell, ClipboardList } from "lucide-react";

function StatCard({ label, value, icon: Icon, href, color }: { label: string; value: number; icon: any; href?: string; color: string }) {
  const inner = (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-6 flex items-center gap-4">
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <div className="text-sm text-muted-foreground">{label}</div>
          <div className="text-3xl font-bold">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

export default function PortalDashboard() {
  const t = useT();
  const { data, isLoading } = useGetPortalDashboard();
  if (isLoading) return <div className="text-muted-foreground">{t("status.loading")}</div>;
  if (!data) return <div className="text-muted-foreground">{t("portal.dashboard.noData")}</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("portal.dashboard.welcome")}, {data.employeeName}</h1>
        <p className="text-muted-foreground mt-1">{t("portal.dashboard.subtitle")}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label={t("portal.stats.assigned")} value={data.assignedVideos} icon={PlayCircle} href="/portal/videos" color="bg-blue-100 text-blue-700" />
        <StatCard label={t("portal.stats.completed")} value={data.completedVideos} icon={CheckCircle2} href="/portal/videos" color="bg-green-100 text-green-700" />
        <StatCard label={t("portal.stats.pendingExams")} value={data.pendingExams} icon={ClipboardList} href="/portal/videos" color="bg-orange-100 text-orange-700" />
        <StatCard label={t("portal.stats.certificates")} value={data.certificates} icon={Award} href="/portal/certificates" color="bg-purple-100 text-purple-700" />
        <StatCard label={t("portal.stats.unread")} value={data.unreadNotifications} icon={Bell} href="/portal/notifications" color="bg-red-100 text-red-700" />
      </div>
      <Card>
        <CardHeader><CardTitle>{t("portal.dashboard.next")}</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{t("portal.dashboard.nextHint")}</p>
          <div className="mt-3 flex gap-2 flex-wrap">
            <Link href="/portal/videos" className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm hover:opacity-90">{t("portal.nav.videos")}</Link>
            <Link href="/portal/certificates" className="px-4 py-2 border rounded-md text-sm hover:bg-muted">{t("portal.nav.certificates")}</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
