import React, { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useLanguage } from "@/lib/i18n";

type Status = {
  status: "active" | "locked";
  paymentMessageEn: string | null;
  paymentMessageAr: string | null;
};

export function LockedScreen() {
  const { language } = useLanguage();
  const ar = language === "ar";
  const [status, setStatus] = useState<Status | null>(null);
  const [branding, setBranding] = useState<{ labName: string | null; labNameAr: string | null; logoUrl: string | null } | null>(null);

  useEffect(() => {
    void fetch("/api/license/status").then((r) => r.json()).then(setStatus);
    void fetch("/api/branding").then((r) => r.json()).then(setBranding);
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40 p-6" dir={ar ? "rtl" : "ltr"} data-testid="locked-screen">
      <div className="max-w-md w-full bg-card rounded-2xl shadow-xl border p-8 text-center space-y-4">
        {branding?.logoUrl && <img src={branding.logoUrl} alt="" className="h-14 mx-auto object-contain" />}
        <div className="w-16 h-16 mx-auto rounded-full bg-red-50 flex items-center justify-center">
          <Lock className="w-8 h-8 text-red-600" />
        </div>
        <h1 className="text-2xl font-bold">
          {ar ? "النظام موقوف مؤقتًا" : "System Temporarily Suspended"}
        </h1>
        <p className="text-muted-foreground text-sm">
          {ar
            ? "تم إيقاف الوصول إلى النظام من قِبل مالك المنصة. يرجى مراجعة جهة الاشتراك."
            : "Access to the system has been suspended by the platform owner. Please contact your subscription administrator."}
        </p>
        {status && (
          <p className="text-sm font-medium text-foreground" data-testid="locked-message">
            {(ar ? status.paymentMessageAr : status.paymentMessageEn) || ""}
          </p>
        )}
        <div className="pt-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/login">{ar ? "تسجيل الدخول" : "Sign in"}</Link>
          </Button>
        </div>
        {(branding?.labName || branding?.labNameAr) && (
          <p className="text-xs text-muted-foreground pt-3 border-t">
            {ar ? branding.labNameAr : branding.labName}
          </p>
        )}
      </div>
    </div>
  );
}
