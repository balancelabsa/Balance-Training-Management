import React, { useEffect, useState } from "react";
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
  Menu,
  X,
  ShieldAlert,
} from "lucide-react";
import { LicenseBanner } from "./LicenseBanner";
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

const ownerNavItems = [
  { href: "/platform", icon: ShieldAlert, labelKey: "nav.platform" },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const [location] = useLocation();
  const t = useT();
  const { data: user } = useGetMe();
  const isOwner = user?.role === "Platform Owner";
  const items = isOwner ? [...ownerNavItems, ...navItems] : navItems;

  return (
    <div className="flex flex-col h-full min-h-0 w-full bg-sidebar">
      <div className="p-4 border-b border-sidebar-border flex items-center gap-3 shrink-0">
        <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-primary-foreground font-bold shrink-0">
          B
        </div>
        <span className="font-semibold text-sidebar-foreground truncate min-w-0">
          {t("app.name")}
        </span>
      </div>
      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-2 space-y-1">
        {items.map((item) => {
          const active =
            location === item.href ||
            (item.href !== "/" && location.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors min-w-0 ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              }`}
            >
              <item.icon className="w-5 h-5 shrink-0" />
              <span className="truncate">{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function Sidebar() {
  // Desktop persistent sidebar
  return (
    <aside className="hidden lg:flex w-64 shrink-0 border-e border-sidebar-border h-full no-print">
      <SidebarContent />
    </aside>
  );
}

function MobileDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { language } = useLanguage();
  const t = useT();
  const isRtl = language === "ar";

  // Lock body scroll when open
  useEffect(() => {
    if (open) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
    return undefined;
  }, [open]);

  return (
    <div
      className={`lg:hidden fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`}
      aria-hidden={!open}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/50 transition-opacity ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />
      {/* Drawer panel */}
      <div
        className={`absolute top-0 ${isRtl ? "right-0" : "left-0"} h-full w-72 max-w-[85vw] shadow-xl transition-transform duration-200 ease-out ${
          open
            ? "translate-x-0"
            : isRtl
              ? "translate-x-full"
              : "-translate-x-full"
        }`}
      >
        <div className="relative h-full">
          <button
            onClick={onClose}
            className={`absolute top-3 ${isRtl ? "left-3" : "right-3"} z-10 p-2 rounded-md text-sidebar-foreground hover:bg-sidebar-accent`}
            aria-label={t("nav.closeMenu")}
          >
            <X className="w-5 h-5" />
          </button>
          <SidebarContent onNavigate={onClose} />
        </div>
      </div>
    </div>
  );
}

export function Header({ onOpenMenu }: { onOpenMenu?: () => void }) {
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
      },
    },
  });

  return (
    <header className="h-14 shrink-0 border-b border-border bg-card flex items-center justify-between px-3 sm:px-4 lg:px-6 no-print gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden shrink-0"
          onClick={onOpenMenu}
          aria-label={t("nav.openMenu")}
        >
          <Menu className="w-5 h-5" />
        </Button>
        <span className="text-sm font-medium text-muted-foreground hidden md:inline-block truncate min-w-0">
          {user?.fullName}
        </span>
      </div>
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setLanguage(language === "en" ? "ar" : "en")}
        >
          {language === "en" ? "ع" : "EN"}
        </Button>
        <Link href="/notifications">
          <Button variant="ghost" size="icon">
            <Bell className="w-5 h-5" />
          </Button>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => logout.mutate()}
          title={t("action.logout")}
        >
          <LogOut className="w-5 h-5" />
        </Button>
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [location] = useLocation();

  // Close drawer on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [location]);

  return (
    <div className="flex h-screen-d w-full bg-background overflow-hidden">
      <Sidebar />
      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <Header onOpenMenu={() => setDrawerOpen(true)} />
        <LicenseBanner />
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-8 min-w-0">
          <div className="w-full max-w-full min-w-0">{children}</div>
        </main>
      </div>
    </div>
  );
}
