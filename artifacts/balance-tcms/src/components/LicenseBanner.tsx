import React, { useEffect, useState } from "react";
import { useLanguage, useT } from "@/lib/i18n";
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
const TITLE_KEY: Record<string, string> = {
  reminder: "license.banner.reminder",
  due: "license.banner.due",
  grace: "license.banner.grace",
};

export function LicenseBanner() {
  const t = useT();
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
  const titleKey = TITLE_KEY[status.phase] ?? TITLE_KEY.reminder!;

  const detail =
    status.phase === "reminder"
      ? t("license.banner.daysToRenewal", { n: status.daysToRenewal ?? 0 })
      : status.phase === "grace"
      ? t("license.banner.graceRemaining", { n: status.gracePeriodDays + (status.daysToRenewal ?? 0) })
      : t("license.banner.pastDue");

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
          <div className="font-semibold">{t(titleKey)}</div>
          <div className="opacity-80 text-xs">
            {detail}
            {customMsg ? ` — ${customMsg}` : ""}
          </div>
        </div>
        <button
          onClick={dismiss}
          className="p-1 rounded hover:bg-black/5"
          aria-label={t("license.banner.dismiss")}
          data-testid="button-dismiss-banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
