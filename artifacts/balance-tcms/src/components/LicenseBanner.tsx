import React, { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { AlertTriangle, X } from "lucide-react";

type Status = {
  status: "active" | "locked";
  phase: "active" | "reminder" | "due" | "grace" | "locked";
  paymentDueDate: string | null;
  renewalEndDate: string | null;
  reminderDays: number;
  gracePeriodDays: number;
  paymentMessageEn: string | null;
  paymentMessageAr: string | null;
  daysToRenewal: number | null;
  daysSinceDue: number | null;
};

const DISMISS_KEY = "license_banner_dismissed";

export function LicenseBanner() {
  const { language } = useLanguage();
  const [status, setStatus] = useState<Status | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    void fetch("/api/license/status", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => setStatus(s));
  }, []);

  useEffect(() => {
    if (!status) return;
    const key = `${status.renewalEndDate ?? ""}|${status.paymentDueDate ?? ""}`;
    setDismissed(sessionStorage.getItem(DISMISS_KEY) === key);
  }, [status]);

  if (!status || status.phase === "active" || status.phase === "locked" || dismissed) return null;

  const ar = language === "ar";
  const titles: Record<string, [string, string]> = {
    reminder: ["Subscription renewal coming up", "تذكير: اقتراب موعد تجديد الاشتراك"],
    due: ["Subscription payment is due", "تنبيه: استحقاق دفع الاشتراك"],
    grace: ["Grace period — please renew now", "أنت في فترة السماح — يرجى التجديد الآن"],
  };
  const [titleEn, titleAr] = titles[status.phase] ?? titles.reminder!;

  const detail =
    status.phase === "reminder"
      ? ar
        ? `يتبقى ${status.daysToRenewal} يوم لانتهاء الاشتراك`
        : `${status.daysToRenewal} day(s) remaining until renewal`
      : status.phase === "grace"
      ? ar
        ? `انتهى الاشتراك. متبقي ${status.gracePeriodDays + (status.daysToRenewal ?? 0)} يوم من فترة السماح`
        : `Subscription expired. ${status.gracePeriodDays + (status.daysToRenewal ?? 0)} day(s) of grace remaining`
      : ar
      ? "تجاوز موعد الدفع المستحق"
      : "Payment past due";

  const customMsg = ar ? status.paymentMessageAr : status.paymentMessageEn;

  const dismiss = () => {
    const key = `${status.renewalEndDate ?? ""}|${status.paymentDueDate ?? ""}`;
    sessionStorage.setItem(DISMISS_KEY, key);
    setDismissed(true);
    void fetch("/api/license/dismiss", { method: "POST", credentials: "include" }).catch(() => {});
  };

  const tone =
    status.phase === "reminder"
      ? "bg-amber-50 border-amber-300 text-amber-900"
      : status.phase === "grace"
      ? "bg-orange-50 border-orange-400 text-orange-900"
      : "bg-red-50 border-red-400 text-red-900";

  return (
    <div className={`border-b ${tone}`} data-testid="license-banner" dir={ar ? "rtl" : "ltr"}>
      <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-3 text-sm">
        <AlertTriangle className="w-5 h-5 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="font-semibold">{ar ? titleAr : titleEn}</div>
          <div className="opacity-80 text-xs">
            {detail}
            {customMsg ? ` — ${customMsg}` : ""}
          </div>
        </div>
        <button
          onClick={dismiss}
          className="p-1 rounded hover:bg-black/5"
          aria-label="dismiss"
          data-testid="button-dismiss-banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
