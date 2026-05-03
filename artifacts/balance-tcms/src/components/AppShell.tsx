import React from "react";
import { Link, useLocation } from "wouter";
import { useLanguage, useT } from "@/lib/i18n";
import { 
  LayoutDashboard, 
  Users, 
  BookOpen, 
  CalendarDays, 
  FileText, 
  Award, 
  ShieldCheck, 
  History, 
  BarChart, 
  Settings,
  LogOut,
  Bell,
  Video,
  PlayCircle,
  ClipboardCheck,
  FileSignature,
  Grid3x3,
  TrendingDown,
  Lock,
  UserPlus,
  Library,
  RotateCcw,
  Activity,
} from "lucide-react";
import { useGetMe, useLogout } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMeQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";

const navItems = [
  { href: "/", icon: LayoutDashboard, labelKey: "nav.dashboard" },
  { href: "/employees", icon: Users, labelKey: "nav.employees" },
  { href: "/training-plans", icon: BookOpen, labelKey: "nav.trainingPlans" },
  { href: "/training-sessions", icon: CalendarDays, labelKey: "nav.trainingSessions" },
  { href: "/exams", icon: FileText, labelKey: "nav.exams" },
  { href: "/video-library", icon: Video, labelKey: "nav.videoLibrary" },
  { href: "/my-videos", icon: PlayCircle, labelKey: "nav.myVideos" },
  { href: "/video-compliance", icon: ClipboardCheck, labelKey: "nav.videoCompliance" },
  { href: "/sops", icon: FileSignature, labelKey: "nav.sops" },
  { href: "/my-sops", icon: FileSignature, labelKey: "nav.mySops" },
  { href: "/competencies", icon: ShieldCheck, labelKey: "nav.competencies" },
  { href: "/competency-matrix", icon: Grid3x3, labelKey: "nav.matrix" },
  { href: "/gap-analysis", icon: TrendingDown, labelKey: "nav.gapAnalysis" },
  { href: "/authorized-tasks", icon: Lock, labelKey: "nav.authorizedTasks" },
  { href: "/onboarding", icon: UserPlus, labelKey: "nav.onboarding" },
  { href: "/knowledge", icon: Library, labelKey: "nav.knowledge" },
  { href: "/corrective", icon: RotateCcw, labelKey: "nav.corrective" },
  { href: "/effectiveness", icon: Activity, labelKey: "nav.effectiveness" },
  { href: "/certificates", icon: Award, labelKey: "nav.certificates" },
  { href: "/notifications", icon: Bell, labelKey: "nav.notifications" },
  { href: "/audit", icon: History, labelKey: "nav.audit" },
  { href: "/reports", icon: BarChart, labelKey: "nav.reports" },
  { href: "/settings", icon: Settings, labelKey: "nav.settings" },
];

export function Sidebar() {
  const [location] = useLocation();
  const t = useT();

  return (
    <div className="w-64 bg-sidebar border-e border-sidebar-border h-screen flex flex-col no-print">
      <div className="p-4 border-b border-sidebar-border flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-primary-foreground font-bold">
          B
        </div>
        <span className="font-semibold text-sidebar-foreground truncate">
          {t("app.name")}
        </span>
      </div>
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
        {navItems.map((item) => {
          const active = location === item.href || (item.href !== "/" && location.startsWith(item.href));
          return (
            <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${active ? "bg-primary text-primary-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}`}>
              <item.icon className="w-5 h-5" />
              <span>{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function Header() {
  const { language, setLanguage } = useLanguage();
  const t = useT();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: user } = useGetMe();
  const logout = useLogout({
    mutation: {
      onSuccess: () => {
        queryClient.setQueryData(getGetMeQueryKey(), null);
        setLocation("/login");
      }
    }
  });

  return (
    <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4 lg:px-6 no-print">
      <div className="flex items-center gap-4">
        <span className="text-sm font-medium text-muted-foreground hidden md:inline-block">
          {user?.fullName}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => setLanguage(language === "en" ? "ar" : "en")}>
          {language === "en" ? "ع" : "EN"}
        </Button>
        <Link href="/notifications">
          <Button variant="ghost" size="icon">
            <Bell className="w-5 h-5" />
          </Button>
        </Link>
        <Button variant="ghost" size="icon" onClick={() => logout.mutate()} title={t("action.logout")}>
          <LogOut className="w-5 h-5" />
        </Button>
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Header />
        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
