import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Lock, Unlock, ShieldAlert } from "lucide-react";
import { useT, useLanguage } from "@/lib/i18n";
import { parseApiError } from "@/lib/errors";

type License = {
  id: number;
  status: "active" | "locked";
  paymentDueDate: string | null;
  renewalEndDate: string | null;
  reminderDays: number;
  gracePeriodDays: number;
  paymentMessageEn: string | null;
  paymentMessageAr: string | null;
  lockedAt: string | null;
  lockedBy: string | null;
  lockReason: string | null;
};

type AuditRow = {
  id: number;
  userName: string;
  module: string;
  action: string;
  ipAddress: string | null;
  createdAt: string;
};

export default function PlatformOwner() {
  const t = useT();
  const { language } = useLanguage();
  const locale = language === "ar" ? "ar-SA" : "en-GB";
  const { toast } = useToast();
  const [license, setLicense] = useState<License | null>(null);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [acting, setActing] = useState(false);
  const [lockReason, setLockReason] = useState("");

  const reload = async () => {
    const [l, a] = await Promise.all([
      fetch("/api/platform/license", { credentials: "include" }).then((r) => r.ok ? r.json() : null),
      fetch("/api/platform/audit?limit=50", { credentials: "include" }).then((r) => r.ok ? r.json() : []),
    ]);
    setLicense(l);
    setAudit(a);
  };

  useEffect(() => {
    void reload();
  }, []);

  const update = <K extends keyof License>(k: K, v: License[K]) =>
    setLicense((s) => (s ? { ...s, [k]: v } : s));

  const handleApiError = async (r: Response) => {
    const { key } = await parseApiError(r);
    toast({ title: t("toast.error"), description: t(key), variant: "destructive" });
  };

  const save = async () => {
    if (!license) return;
    setSaving(true);
    try {
      const body = {
        paymentDueDate: license.paymentDueDate || null,
        renewalEndDate: license.renewalEndDate || null,
        reminderDays: Number(license.reminderDays),
        gracePeriodDays: Number(license.gracePeriodDays),
        paymentMessageEn: license.paymentMessageEn || null,
        paymentMessageAr: license.paymentMessageAr || null,
      };
      const r = await fetch("/api/platform/license", {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) { await handleApiError(r); return; }
      const updated = await r.json();
      setLicense(updated);
      toast({ title: t("toast.saved") });
      void reload();
    } finally {
      setSaving(false);
    }
  };

  const doLock = async () => {
    setActing(true);
    try {
      const r = await fetch("/api/platform/lock", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: lockReason || undefined }),
      });
      if (!r.ok) { await handleApiError(r); return; }
      const updated = await r.json();
      setLicense(updated);
      setLockReason("");
      toast({ title: t("toast.systemLocked") });
      void reload();
    } finally {
      setActing(false);
    }
  };

  const doUnlock = async () => {
    setActing(true);
    try {
      const r = await fetch("/api/platform/unlock", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(license?.renewalEndDate ? { renewalEndDate: license.renewalEndDate } : {}),
      });
      if (!r.ok) { await handleApiError(r); return; }
      const updated = await r.json();
      setLicense(updated);
      toast({ title: t("toast.systemUnlocked") });
      void reload();
    } finally {
      setActing(false);
    }
  };

  if (!license) {
    return <div className="flex justify-center py-10"><Loader2 className="animate-spin w-6 h-6 text-muted-foreground" /></div>;
  }

  const locked = license.status === "locked";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" data-testid="page-title-platform">
          {t("owner.title")}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">{t("owner.subtitle")}</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" /> {t("owner.licenseStatus")}
          </CardTitle>
          <Badge variant={locked ? "destructive" : "default"} data-testid="badge-license-status">
            {t(locked ? "owner.locked" : "owner.active")}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {locked && (
            <>
              <div><span className="text-muted-foreground">{t("owner.lockedAt")}</span> {license.lockedAt ? new Date(license.lockedAt).toLocaleString(locale) : "—"}</div>
              <div><span className="text-muted-foreground">{t("owner.lockedBy")}</span> {license.lockedBy ?? "—"}</div>
              <div><span className="text-muted-foreground">{t("owner.lockReasonShown")}</span> {license.lockReason ?? "—"}</div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t("owner.systemLock")}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {!locked ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="lockReason">{t("owner.lockReason")}</Label>
                <Input id="lockReason" value={lockReason} onChange={(e) => setLockReason(e.target.value)} placeholder={t("owner.lockReasonPlaceholder")} data-testid="input-lock-reason" />
              </div>
              <Button variant="destructive" onClick={doLock} disabled={acting} data-testid="button-stop-system">
                {acting ? <Loader2 className="w-4 h-4 me-2 animate-spin" /> : <Lock className="w-4 h-4 me-2" />}
                {t("owner.stopNow")}
              </Button>
              <p className="text-xs text-muted-foreground">{t("owner.stopHelp")}</p>
            </>
          ) : (
            <>
              <Button onClick={doUnlock} disabled={acting} data-testid="button-unlock-system">
                {acting ? <Loader2 className="w-4 h-4 me-2 animate-spin" /> : <Unlock className="w-4 h-4 me-2" />}
                {t("owner.unlock")}
              </Button>
              <p className="text-xs text-muted-foreground">{t("owner.unlockHelp")}</p>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t("owner.subscriptionRenewal")}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="paymentDueDate">{t("owner.paymentDueDate")}</Label>
              <Input id="paymentDueDate" type="date" value={license.paymentDueDate ?? ""} onChange={(e) => update("paymentDueDate", e.target.value || null)} data-testid="input-payment-due" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="renewalEndDate">{t("owner.renewalEndDate")}</Label>
              <Input id="renewalEndDate" type="date" value={license.renewalEndDate ?? ""} onChange={(e) => update("renewalEndDate", e.target.value || null)} data-testid="input-renewal-end" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reminderDays">{t("owner.reminderDays")}</Label>
              <Input id="reminderDays" type="number" min={0} max={365} value={license.reminderDays} onChange={(e) => update("reminderDays", Number(e.target.value))} data-testid="input-reminder-days" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gracePeriodDays">{t("owner.gracePeriodDays")}</Label>
              <Input id="gracePeriodDays" type="number" min={0} max={365} value={license.gracePeriodDays} onChange={(e) => update("gracePeriodDays", Number(e.target.value))} data-testid="input-grace-days" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="msgEn">{t("owner.msgEn")}</Label>
            <Textarea id="msgEn" rows={2} value={license.paymentMessageEn ?? ""} onChange={(e) => update("paymentMessageEn", e.target.value)} placeholder={t("owner.msgEnPlaceholder")} data-testid="input-msg-en" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="msgAr">{t("owner.msgAr")}</Label>
            <Textarea id="msgAr" rows={2} dir="rtl" value={license.paymentMessageAr ?? ""} onChange={(e) => update("paymentMessageAr", e.target.value)} placeholder={t("owner.msgArPlaceholder")} data-testid="input-msg-ar" />
          </div>
          <div className="flex justify-end">
            <Button onClick={save} disabled={saving} data-testid="button-save-license">
              {saving && <Loader2 className="w-4 h-4 me-2 animate-spin" />}
              {t("action.saveSettings")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t("owner.audit")}</CardTitle></CardHeader>
        <CardContent>
          <div className="text-xs space-y-1 max-h-96 overflow-auto" data-testid="audit-log">
            {audit.map((a) => (
              <div key={a.id} className="flex gap-2 border-b py-1.5">
                <span className="text-muted-foreground w-40 shrink-0">{new Date(a.createdAt).toLocaleString(locale)}</span>
                <span className="font-medium w-40 shrink-0 truncate">{a.userName}</span>
                <span className="text-blue-600 w-32 shrink-0 truncate">{a.module}</span>
                <span className="flex-1 truncate">{a.action}</span>
                <span className="text-muted-foreground w-32 shrink-0 truncate">{a.ipAddress ?? ""}</span>
              </div>
            ))}
            {!audit.length && <div className="text-muted-foreground">{t("state.noEntries")}</div>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
