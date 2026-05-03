import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Lock, Unlock, ShieldAlert } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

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
  const { language } = useLanguage();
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
      if (!r.ok) throw new Error(await r.text());
      const updated = await r.json();
      setLicense(updated);
      toast({ title: language === "ar" ? "تم الحفظ" : "Saved" });
      void reload();
    } catch (e: any) {
      toast({ title: "Error", description: e?.message ?? "", variant: "destructive" });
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
      if (!r.ok) throw new Error(await r.text());
      const updated = await r.json();
      setLicense(updated);
      setLockReason("");
      toast({ title: language === "ar" ? "تم إيقاف النظام" : "System locked" });
      void reload();
    } catch (e: any) {
      toast({ title: "Error", description: e?.message ?? "", variant: "destructive" });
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
      if (!r.ok) throw new Error(await r.text());
      const updated = await r.json();
      setLicense(updated);
      toast({ title: language === "ar" ? "تم تفعيل النظام" : "System unlocked" });
      void reload();
    } catch (e: any) {
      toast({ title: "Error", description: e?.message ?? "", variant: "destructive" });
    } finally {
      setActing(false);
    }
  };

  if (!license) {
    return <div className="flex justify-center py-10"><Loader2 className="animate-spin w-6 h-6 text-muted-foreground" /></div>;
  }

  const ar = language === "ar";
  const locked = license.status === "locked";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" data-testid="page-title-platform">
          {ar ? "إعدادات مالك المنصة" : "Platform Owner Settings"}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          {ar ? "للاستخدام من قبل مالك المنصة فقط" : "Restricted to the Platform Owner."}
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" /> {ar ? "حالة الترخيص" : "License Status"}
          </CardTitle>
          <Badge variant={locked ? "destructive" : "default"} data-testid="badge-license-status">
            {locked ? (ar ? "موقوف" : "Locked") : (ar ? "مفعّل" : "Active")}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {locked && (
            <>
              <div><span className="text-muted-foreground">{ar ? "وقت الإيقاف:" : "Locked at:"}</span> {license.lockedAt ? new Date(license.lockedAt).toLocaleString() : "—"}</div>
              <div><span className="text-muted-foreground">{ar ? "تم بواسطة:" : "By:"}</span> {license.lockedBy ?? "—"}</div>
              <div><span className="text-muted-foreground">{ar ? "السبب:" : "Reason:"}</span> {license.lockReason ?? "—"}</div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{ar ? "قفل/تفعيل النظام" : "System Lock"}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {!locked ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="lockReason">{ar ? "سبب الإيقاف (اختياري)" : "Lock reason (optional)"}</Label>
                <Input id="lockReason" value={lockReason} onChange={(e) => setLockReason(e.target.value)} placeholder={ar ? "عدم سداد الاشتراك" : "Non-payment"} data-testid="input-lock-reason" />
              </div>
              <Button variant="destructive" onClick={doLock} disabled={acting} data-testid="button-stop-system">
                {acting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Lock className="w-4 h-4 mr-2" />}
                {ar ? "إيقاف النظام الآن" : "Stop System Now"}
              </Button>
              <p className="text-xs text-muted-foreground">
                {ar
                  ? "سيمنع جميع المستخدمين عدا مالك المنصة من تسجيل الدخول واستخدام النظام."
                  : "All non-owner sessions will be terminated and login disabled until you unlock."}
              </p>
            </>
          ) : (
            <>
              <Button onClick={doUnlock} disabled={acting} data-testid="button-unlock-system">
                {acting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Unlock className="w-4 h-4 mr-2" />}
                {ar ? "تفعيل النظام" : "Unlock System"}
              </Button>
              <p className="text-xs text-muted-foreground">
                {ar
                  ? "سيتم استئناف وصول جميع المستخدمين. تأكد من تحديث تاريخ التجديد أدناه."
                  : "All user access will resume. Be sure to update the renewal date below first."}
              </p>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{ar ? "الاشتراك والتجديد والتذكيرات" : "Subscription, Renewal & Reminders"}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="paymentDueDate">{ar ? "تاريخ استحقاق الدفع" : "Payment Due Date"}</Label>
              <Input id="paymentDueDate" type="date" value={license.paymentDueDate ?? ""} onChange={(e) => update("paymentDueDate", e.target.value || null)} data-testid="input-payment-due" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="renewalEndDate">{ar ? "تاريخ نهاية التجديد" : "Renewal End Date"}</Label>
              <Input id="renewalEndDate" type="date" value={license.renewalEndDate ?? ""} onChange={(e) => update("renewalEndDate", e.target.value || null)} data-testid="input-renewal-end" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reminderDays">{ar ? "بدء التذكير قبل (أيام)" : "Reminder starts (days before)"}</Label>
              <Input id="reminderDays" type="number" min={0} max={365} value={license.reminderDays} onChange={(e) => update("reminderDays", Number(e.target.value))} data-testid="input-reminder-days" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gracePeriodDays">{ar ? "فترة السماح (أيام)" : "Grace period (days)"}</Label>
              <Input id="gracePeriodDays" type="number" min={0} max={365} value={license.gracePeriodDays} onChange={(e) => update("gracePeriodDays", Number(e.target.value))} data-testid="input-grace-days" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="msgEn">{ar ? "نص رسالة الدفع (إنجليزي)" : "Payment message (English)"}</Label>
            <Textarea id="msgEn" rows={2} value={license.paymentMessageEn ?? ""} onChange={(e) => update("paymentMessageEn", e.target.value)} placeholder="Please renew your subscription to avoid suspension." data-testid="input-msg-en" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="msgAr">{ar ? "نص رسالة الدفع (عربي)" : "Payment message (Arabic)"}</Label>
            <Textarea id="msgAr" rows={2} dir="rtl" value={license.paymentMessageAr ?? ""} onChange={(e) => update("paymentMessageAr", e.target.value)} placeholder="يرجى تجديد الاشتراك لتجنب إيقاف الخدمة." data-testid="input-msg-ar" />
          </div>
          <div className="flex justify-end">
            <Button onClick={save} disabled={saving} data-testid="button-save-license">
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {ar ? "حفظ الإعدادات" : "Save Settings"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{ar ? "سجل التدقيق (آخر 50)" : "Audit Log (last 50)"}</CardTitle></CardHeader>
        <CardContent>
          <div className="text-xs space-y-1 max-h-96 overflow-auto" data-testid="audit-log">
            {audit.map((a) => (
              <div key={a.id} className="flex gap-2 border-b py-1.5">
                <span className="text-muted-foreground w-40 shrink-0">{new Date(a.createdAt).toLocaleString()}</span>
                <span className="font-medium w-40 shrink-0 truncate">{a.userName}</span>
                <span className="text-blue-600 w-32 shrink-0 truncate">{a.module}</span>
                <span className="flex-1 truncate">{a.action}</span>
                <span className="text-muted-foreground w-32 shrink-0 truncate">{a.ipAddress ?? ""}</span>
              </div>
            ))}
            {!audit.length && <div className="text-muted-foreground">No entries.</div>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
