import React from "react";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useT, useLanguage } from "@/lib/i18n";
import { User } from "lucide-react";

export default function PortalProfile() {
  const t = useT();
  const { language } = useLanguage();
  const { data: user } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  if (!user) return null;
  const fmt = (d: any) => d ? new Date(d).toLocaleString(language === "ar" ? "ar-SA" : "en-GB") : "—";
  const u: any = user;
  return (
    <div className="space-y-4 max-w-2xl">
      <h1 className="text-2xl font-bold flex items-center gap-2"><User className="w-6 h-6" /> {t("portal.profile.title")}</h1>
      <Card>
        <CardHeader><CardTitle>{u.fullName}</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div><span className="text-muted-foreground">{t("portal.profile.username")}:</span> <span className="font-medium">{u.username || "—"}</span></div>
          <div><span className="text-muted-foreground">{t("label.email")}:</span> <span className="font-medium">{u.email}</span></div>
          <div><span className="text-muted-foreground">{t("portal.profile.role")}:</span> <span className="font-medium">{u.role}</span></div>
          <div><span className="text-muted-foreground">{t("portal.profile.lastLogin")}:</span> <span className="font-medium">{fmt(u.lastLoginAt)}</span></div>
        </CardContent>
      </Card>
    </div>
  );
}
