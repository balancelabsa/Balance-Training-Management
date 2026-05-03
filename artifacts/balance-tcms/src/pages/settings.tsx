import React from "react";
import { useGetSettings } from "@workspace/api-client-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

export default function Settings() {
  const { data: settings, isLoading } = useGetSettings();
  const { language, setLanguage } = useLanguage();

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.settings" />

      <Card>
        <CardHeader>
          <CardTitle>Language</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Button variant={language === "en" ? "default" : "outline"} onClick={() => setLanguage("en")}>
            English
          </Button>
          <Button variant={language === "ar" ? "default" : "outline"} onClick={() => setLanguage("ar")}>
            العربية
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Organization</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {isLoading || !settings ? (
            <div className="text-muted-foreground">Loading...</div>
          ) : (
            <>
              <div><span className="text-muted-foreground">Lab name:</span> {settings.labName}</div>
              <div dir="rtl"><span className="text-muted-foreground">اسم المختبر:</span> {settings.labNameAr}</div>
              <div><span className="text-muted-foreground">Default passing score:</span> {settings.defaultPassingScore}%</div>
              <div><span className="text-muted-foreground">Default competency validity:</span> {settings.defaultCompetencyValidityMonths} months</div>
              <div><span className="text-muted-foreground">Email notifications:</span> {settings.emailNotificationsEnabled ? "Enabled" : "Disabled"}</div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
