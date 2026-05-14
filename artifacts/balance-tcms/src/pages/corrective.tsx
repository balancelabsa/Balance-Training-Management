import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch } from "@/lib/api";
import { useT, useLanguage } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, AlertCircle, Lock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const REASONS = ["Data Entry Error", "Sample Rejection Error", "SOP Deviation", "Customer Complaint", "Failed Competency", "Failed Exam", "QC Error", "Device Misuse", "Safety Incident", "Repeated Mistake", "LIS Workflow Error", "Result Reporting Error", "Critical Value Handling Error", "Patient Identification Error"];

const RISK_BADGE: Record<string, string> = {
  Critical: "bg-red-600 text-white", High: "bg-orange-500 text-white",
  Medium: "bg-yellow-500 text-black", Low: "bg-blue-400 text-white",
};

type Trigger = {
  id: number;
  employeeId: number;
  employeeName?: string | null;
  reason: string;
  riskLevel: string;
  recommendedPlanId?: number | null;
  responsibleUserId?: number | null;
  dueDate?: string | null;
  actionRequired?: string | null;
  executionStatus: string;
  closeReason?: string | null;
  videoAssignmentId?: number | null;
  retrainingAssignment?: {
    id: number; viewStatus: string; examStatus: string; finalStatus: string;
    attemptsUsed: number; lastScore: string | null; completedAt: string | null;
  } | null;
};

export default function CorrectivePage() {
  const t = useT();
  const { language } = useLanguage();
  const ar = language === "ar";
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [closeFor, setCloseFor] = useState<Trigger | null>(null);
  const [closeReason, setCloseReason] = useState("");
  const [form, setForm] = useState<any>({ riskLevel: "Medium", reason: REASONS[0] });

  const { data: triggers = [] } = useQuery<Trigger[]>({ queryKey: ["corrective"], queryFn: () => apiGet("/api/corrective-triggers") });
  const { data: lookups } = useQuery<any>({ queryKey: ["lookups"], queryFn: () => apiGet("/api/lookups/all") });
  const { data: users = [] } = useQuery<any[]>({ queryKey: ["users-list"], queryFn: async () => { try { return (await apiGet("/api/users")) as any[]; } catch { return []; } } });
  const employees = lookups?.employees ?? [];
  const plans = lookups?.plans ?? [];
  const empName = (id: number) => employees.find((e: any) => e.id === id)?.fullName ?? "?";

  const create = useMutation({
    mutationFn: (b: any) => apiPost("/api/corrective-triggers", b),
    onSuccess: (r: any) => {
      qc.invalidateQueries({ queryKey: ["corrective"] });
      setOpen(false);
      setForm({ riskLevel: "Medium", reason: REASONS[0] });
      toast({
        title: ar ? "تم إنشاء طلب إعادة التدريب" : "Corrective retraining created",
        description: r?.videoAssignmentId
          ? (ar ? "تم تعيين تدريب جديد للموظف في بوابته." : "A fresh training assignment was created for the employee.")
          : (ar ? "تنبيه: لا يوجد فيديو مرتبط بالخطة، لم يتم إنشاء تكليف." : "Warning: no video on selected plan; no assignment created."),
      });
    },
    onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e?.message || "Failed" }),
  });

  const closeMut = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      apiPatch(`/api/corrective-triggers/${id}`, { executionStatus: "Closed", closeReason: reason || undefined }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["corrective"] });
      setCloseFor(null); setCloseReason("");
      toast({ title: ar ? "تم إغلاق الطلب" : "Trigger closed" });
    },
    onError: (e: any) => toast({
      variant: "destructive",
      title: ar ? "تعذر الإغلاق" : "Close blocked",
      description: e?.message || (ar ? "يجب إكمال إعادة التدريب أو إدخال سبب موثق (5 أحرف+)" : "Complete the retraining or provide an admin reason (5+ chars)."),
    }),
  });

  const fmtAssignment = (tr: Trigger) => {
    const a = tr.retrainingAssignment;
    if (!a) return ar ? "لا يوجد تكليف مرتبط" : "No linked assignment";
    if (a.finalStatus === "Completed") return ar ? `مكتمل (${a.lastScore ?? "—"}%)` : `Completed (${a.lastScore ?? "—"}%)`;
    if (a.viewStatus === "NotStarted") return ar ? "لم يبدأ بعد" : "Not started";
    if (a.examStatus === "NotAttempted") return ar ? "شاهد الفيديو، لم يبدأ الاختبار" : "Video opened, exam pending";
    return ar ? `قيد التنفيذ (محاولات ${a.attemptsUsed})` : `In progress (${a.attemptsUsed} attempt${a.attemptsUsed === 1 ? "" : "s"})`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{t("corr.title")}</h1>
        <Button onClick={() => setOpen(true)} data-testid="btn-add-corrective">
          <Plus className="w-4 h-4 me-1" />{t("corr.add")}
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {triggers.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              {ar ? "لا توجد طلبات." : "No triggers."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="p-3 text-start">{t("compliance.employee")}</th>
                    <th className="p-3 text-start">{t("corr.reason")}</th>
                    <th className="p-3 text-start">{t("gap.risk")}</th>
                    <th className="p-3 text-start">{ar ? "الاستحقاق" : "Due"}</th>
                    <th className="p-3 text-start">{ar ? "حالة إعادة التدريب" : "Retraining"}</th>
                    <th className="p-3 text-start">{t("corr.execStatus")}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {triggers.map((tr) => (
                    <tr key={tr.id} className="border-t" data-testid={`corr-${tr.id}`}>
                      <td className="p-3">{tr.employeeName || empName(tr.employeeId)}</td>
                      <td className="p-3">{tr.reason}</td>
                      <td className="p-3"><Badge className={RISK_BADGE[tr.riskLevel]}>{tr.riskLevel}</Badge></td>
                      <td className="p-3 text-muted-foreground">{tr.dueDate ?? "—"}</td>
                      <td className="p-3">
                        <span className={
                          tr.retrainingAssignment?.finalStatus === "Completed"
                            ? "text-green-700 font-medium"
                            : "text-muted-foreground"
                        }>{fmtAssignment(tr)}</span>
                      </td>
                      <td className="p-3">
                        <Badge variant={tr.executionStatus === "Closed" ? "default" : "secondary"}>
                          {tr.executionStatus}
                        </Badge>
                      </td>
                      <td className="p-3">
                        {tr.executionStatus !== "Closed" && (
                          <Button size="sm" variant="outline" onClick={() => { setCloseFor(tr); setCloseReason(""); }} data-testid={`btn-close-${tr.id}`}>
                            <Lock className="w-3.5 h-3.5 me-1" />{ar ? "إغلاق" : "Close"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{t("corr.add")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>{t("compliance.employee")}</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={form.employeeId ?? ""} onChange={(e) => setForm({ ...form, employeeId: Number(e.target.value) })} data-testid="select-corr-emp">
                <option value="">—</option>
                {employees.map((e: any) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
              </select>
            </div>
            <div>
              <Label>{t("corr.reason")}</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}>
                {REASONS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t("gap.risk")}</Label>
                <select className="w-full h-9 border rounded px-2 bg-background" value={form.riskLevel} onChange={(e) => setForm({ ...form, riskLevel: e.target.value })}>
                  <option>Low</option><option>Medium</option><option>High</option><option>Critical</option>
                </select>
              </div>
              <div>
                <Label>{ar ? "الخطة (التدريب المرتبط)" : "Training Plan"}</Label>
                <select className="w-full h-9 border rounded px-2 bg-background" value={form.recommendedPlanId ?? ""} onChange={(e) => setForm({ ...form, recommendedPlanId: e.target.value ? Number(e.target.value) : null })} data-testid="select-corr-plan">
                  <option value="">—</option>
                  {plans.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <Label>{ar ? "تاريخ الاستحقاق" : "Due date"}</Label>
                <Input type="date" value={form.dueDate ?? ""} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
              </div>
              <div>
                <Label>{ar ? "المسؤول عن المتابعة" : "Responsible user"}</Label>
                <select className="w-full h-9 border rounded px-2 bg-background" value={form.responsibleUserId ?? ""} onChange={(e) => setForm({ ...form, responsibleUserId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">—</option>
                  {users.map((u: any) => <option key={u.id} value={u.id}>{u.fullName} ({u.role})</option>)}
                </select>
              </div>
            </div>
            <div>
              <Label>{t("corr.action")}</Label>
              <Input value={form.actionRequired ?? ""} onChange={(e) => setForm({ ...form, actionRequired: e.target.value })} />
            </div>
            <div>
              <Label>{ar ? "تفاصيل / الوصف" : "Description"}</Label>
              <Textarea rows={2} value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="text-xs text-muted-foreground flex items-start gap-1.5 bg-muted/50 rounded p-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{ar
                ? "عند الحفظ سيتم إنشاء تكليف تدريب جديد مستقل للموظف يظهر في بوابته كتدريب مطلوب — حتى لو سبق له اجتياز نفس التدريب. السجل القديم يُحفظ كما هو."
                : "Saving will create a brand-new, independent training assignment for the employee — visible in their portal as required, even if they previously passed the same training. Prior records are preserved."}
              </span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("action.cancel")}</Button>
            <Button onClick={() => create.mutate(form)} disabled={!form.employeeId || create.isPending} data-testid="btn-save-corr">
              {t("action.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close dialog with reason */}
      <Dialog open={!!closeFor} onOpenChange={(v) => !v && setCloseFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{ar ? "إغلاق طلب إعادة التدريب" : "Close corrective trigger"}</DialogTitle>
          </DialogHeader>
          {closeFor && (
            <div className="space-y-3">
              <div className="text-sm">
                <div className="text-muted-foreground">{ar ? "الموظف:" : "Employee:"} <span className="text-foreground font-medium">{closeFor.employeeName || empName(closeFor.employeeId)}</span></div>
                <div className="text-muted-foreground">{ar ? "حالة إعادة التدريب:" : "Retraining status:"} <span className="text-foreground font-medium">{fmtAssignment(closeFor)}</span></div>
              </div>
              {closeFor.retrainingAssignment?.finalStatus !== "Completed" && (
                <div className="text-xs text-amber-700 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 rounded p-2 flex items-start gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{ar
                    ? "إعادة التدريب لم تكتمل. الإغلاق يتطلب صلاحية أدمن مع سبب موثق (5 أحرف على الأقل)."
                    : "Retraining is not completed. Closing requires admin override with a documented reason (5+ chars)."}
                  </span>
                </div>
              )}
              <div>
                <Label>{ar ? "سبب الإغلاق (موثق)" : "Close reason (documented)"}</Label>
                <Textarea rows={2} value={closeReason} onChange={(e) => setCloseReason(e.target.value)} placeholder={ar ? "مثال: تم إكمال التدريب خارج النظام بإثبات حضور" : "e.g. completed offline with attendance proof"} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloseFor(null)}>{t("action.cancel")}</Button>
            <Button onClick={() => closeFor && closeMut.mutate({ id: closeFor.id, reason: closeReason })} disabled={closeMut.isPending} data-testid="btn-confirm-close">
              {ar ? "تأكيد الإغلاق" : "Confirm close"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
