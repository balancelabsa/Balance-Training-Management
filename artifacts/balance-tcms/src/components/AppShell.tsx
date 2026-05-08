import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useLanguage, useT } from "@/lib/i18n";
import { ChevronDown, LogOut, Bell, Menu, X } from "lucide-react";
import { LicenseBanner } from "./LicenseBanner";
import { useGetMe, useLogout } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetMeQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  DASHBOARD_ITEM,
  NAV_GROUPS,
  OWNER_GROUP,
  findNavLocation,
  type NavGroup,
  type NavItem,
} from "@/lib/nav-config";

const STORAGE_KEY = "tcms.sidebar.openGroups";

function loadOpenGroups(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {};
}

function NavLinkItem({
  item,
  active,
  nested,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  nested?: boolean;
  onNavigate?: () => void;
}) {
  const t = useT();
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors min-w-0 text-sm ${
        nested ? "ms-2" : ""
      } ${
        active
          ? "bg-primary text-primary-foreground font-medium"
          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      }`}
      data-testid={`nav-${item.href.replace(/\//g, "-") || "home"}`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span className="truncate">{t(item.labelKey)}</span>
    </Link>
  );
}

function GroupSection({
  group,
  currentPath,
  open,
  onToggle,
  onNavigate,
}: {
  group: NavGroup;
  currentPath: string;
  open: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}) {
  const t = useT();
  const Icon = group.icon;
  const containsActive = group.items.some(
    (it) => currentPath === it.href || currentPath.startsWith(it.href + "/"),
  );
  const expanded = open || containsActive;
  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs font-semibold uppercase tracking-wide transition-colors ${
          containsActive
            ? "text-primary"
            : "text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent"
        }`}
        data-testid={`navgroup-${group.id}`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span className="flex-1 text-start truncate">{t(group.labelKey)}</span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      </button>
      {expanded && (
        <div className="space-y-0.5 pb-1">
          {group.items.map((it) => (
            <NavLinkItem
              key={it.href}
              item={it}
              active={
                currentPath === it.href || currentPath.startsWith(it.href + "/")
              }
              nested
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const [location] = useLocation();
  const t = useT();
  const { data: user } = useGetMe();
  const isOwner = user?.role === "Platform Owner";
  const groups = useMemo(
    () => (isOwner ? [OWNER_GROUP, ...NAV_GROUPS] : NAV_GROUPS),
    [isOwner],
  );
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    loadOpenGroups(),
  );

  // Auto-open the group containing the current path
  useEffect(() => {
    const { group } = findNavLocation(location, isOwner);
    if (group && !openGroups[group.id]) {
      setOpenGroups((prev) => {
        const next = { ...prev, [group.id]: true };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location, isOwner]);

  const toggle = (id: string) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const dashboardActive = location === "/" || location === "";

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
      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-2 space-y-2">
        <NavLinkItem
          item={DASHBOARD_ITEM}
          active={dashboardActive}
          onNavigate={onNavigate}
        />
        <div className="h-px bg-sidebar-border my-1" />
        {groups.map((g) => (
          <GroupSection
            key={g.id}
            group={g}
            currentPath={location}
            open={!!openGroups[g.id]}
            onToggle={() => toggle(g.id)}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
    </div>
  );
}

export function Sidebar() {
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
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/50 transition-opacity ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />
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
