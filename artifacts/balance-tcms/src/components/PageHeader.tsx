import React from "react";
import { Link, useLocation } from "wouter";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Plus, ChevronRight, ChevronLeft, Home } from "lucide-react";
import { useGetMe } from "@workspace/api-client-react";
import { findNavLocation } from "@/lib/nav-config";
import { useLanguage } from "@/lib/i18n";

interface PageHeaderProps {
  titleKey: string;
  descriptionKey?: string;
  actionKey?: string;
  onAction?: () => void;
  children?: React.ReactNode;
  /** Hide the breadcrumb (e.g. on the dashboard root). */
  hideBreadcrumb?: boolean;
}

export function PageHeader({
  titleKey,
  descriptionKey,
  actionKey,
  onAction,
  children,
  hideBreadcrumb,
}: PageHeaderProps) {
  const t = useT();
  const { language } = useLanguage();
  const [location] = useLocation();
  const { data: user } = useGetMe();
  const isOwner = user?.role === "Platform Owner";
  const { group, item } = findNavLocation(location, isOwner);
  const Chevron = language === "ar" ? ChevronLeft : ChevronRight;
  const showCrumbs = !hideBreadcrumb && location !== "/";

  return (
    <div className="mb-6 space-y-2">
      {showCrumbs && (
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1 text-xs text-muted-foreground flex-wrap"
        >
          <Link
            href="/"
            className="flex items-center gap-1 hover:text-foreground transition-colors"
          >
            <Home className="w-3 h-3" />
            {t("nav.dashboard")}
          </Link>
          {group && (
            <>
              <Chevron className="w-3 h-3 opacity-60" />
              <span>{t(group.labelKey)}</span>
            </>
          )}
          {item && (
            <>
              <Chevron className="w-3 h-3 opacity-60" />
              <span className="text-foreground font-medium">
                {t(item.labelKey)}
              </span>
            </>
          )}
        </nav>
      )}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t(titleKey)}
          </h1>
          {descriptionKey && (
            <p className="text-muted-foreground mt-1">{t(descriptionKey)}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {children}
          {actionKey && onAction && (
            <Button onClick={onAction}>
              <Plus className="w-4 h-4 me-2" />
              {t(actionKey)}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
