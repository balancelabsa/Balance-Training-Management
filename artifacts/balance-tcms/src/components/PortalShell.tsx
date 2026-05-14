import React, { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useGetMe, useLogout, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useT, useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, PlayCircle, Award, Bell, LogOut, Globe, User } from "lucide-react";

const NAV = [
  { href: "/portal", labelKey: "portal.nav.dashboard", icon: LayoutDashboard },
  { href: "/portal/videos", labelKey: "portal.nav.videos", icon: PlayCircle },
  { href: "/portal/certificates", labelKey: "portal.nav.certificates", icon: Award },
  { href: "/portal/notifications", labelKey: "portal.nav.notifications", icon: Bell },
  { href: "/portal/profile", labelKey: "portal.nav.profile", icon: User },
];

export default function PortalShell({ children }: { children: ReactNode }) {
  const t = useT();
  const { language, setLanguage } = useLanguage();
  const [location, setLocation] = useLocation();
  const { data: user } = useGetMe({ query: { retry: false, queryKey: getGetMeQueryKey() } });
  const qc = useQueryClient();
  const logout = useLogout({
    mutation: {
      onSuccess: () => {
        qc.clear();
        setLocation("/login");
      },
    },
  });

  return (
    <div className="min-h-dvh flex flex-col bg-muted/30" dir={language === "ar" ? "rtl" : "ltr"}>
      <header className="bg-card border-b sticky top-0 z-30">
        <div className="container mx-auto px-4 h-16 flex items-center gap-4">
          <Link href="/portal" className="flex items-center gap-2 font-bold text-lg text-primary">
            <div className="w-8 h-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center">B</div>
            <span className="hidden sm:inline">{t("portal.title")}</span>
          </Link>
          <nav className="flex-1 flex items-center gap-1 overflow-x-auto">
            {NAV.map((it) => {
              const Icon = it.icon;
              const active = location === it.href || (it.href !== "/portal" && location.startsWith(it.href));
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm whitespace-nowrap ${
                    active ? "bg-primary text-primary-foreground" : "hover:bg-muted text-muted-foreground"
                  }`}
                  data-testid={`portal-nav-${it.href.replace(/\//g, "-")}`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden md:inline">{t(it.labelKey)}</span>
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setLanguage(language === "ar" ? "en" : "ar")}>
              <Globe className="w-4 h-4 me-1" />
              {language === "ar" ? "EN" : "ع"}
            </Button>
            <span className="text-sm text-muted-foreground hidden lg:inline">{user?.fullName}</span>
            <Button variant="outline" size="sm" onClick={() => logout.mutate()} data-testid="portal-logout">
              <LogOut className="w-4 h-4 me-1" />
              <span className="hidden sm:inline">{t("action.logout")}</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="flex-1 container mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
