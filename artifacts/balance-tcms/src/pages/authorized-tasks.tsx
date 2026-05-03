import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost } from "@/lib/api";
import { useT, useLanguage } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Lock, LockOpen } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const STATUS_BADGE: Record<string, string> = {
  Authorized: "bg-green-600 text-white",
  PendingTraining: "bg-gray-400 text-white",
  PendingExam: "bg-blue-400 text-white",
  PendingCompetency: "bg-blue-500 text-white",
  PendingApproval: "bg-blue-600 text-white",
  Suspended: "bg-orange-600 text-white",
  Expired: "bg-red-600 text-white",
};

export default function AuthorizedTasksPage() {
  const t = useT();
  const { language } = useLanguage();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<any>({ riskLevel: "Medium", jobTitleIds: [], requiredPlanIds: [], requiredCompetencyPlanIds: [] });

  const { data: tasks = [] } = useQuery<any[]>({ queryKey: ["tasks"], queryFn: () => apiGet("/api/authorized-tasks") });
  const { data: auths = [] } = useQuery<any[]>({ queryKey: ["task-auths"], queryFn: () => apiGet("/api/employee-task-authorizations") });
  const { data: lookups } = useQuery<any>({ queryKey: ["lookups"], queryFn: () => apiGet("/api/lookups/all") });
  const employees = lookups?.employees ?? [];
  const departments = lookups?.departments ?? [];
  const plans = lookups?.plans ?? [];

  const create = useMutation({ mutationFn: (b: any) => apiPost("/api/authorized-tasks", b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["tasks"] }); setCreateOpen(false); toast({ title: "Task created" }); } });
  const setAuth = useMutation({ mutationFn: (b: any) => apiPost("/api/employee-task-authorizations", b),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["task-auths"] }) });
  const suspend = useMutation({ mutationFn: ({ id, reason }: any) => apiPost(`/api/employee-task-authorizations/${id}/suspend`, { reason }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["task-auths"] }); toast({ title: "Suspended" }); } });
  const reactivate = useMutation({ mutationFn: (id: number) => apiPost(`/api/employee-task-authorizations/${id}/reactivate`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["task-auths"] }); toast({ title: "Reactivated" }); } });

  const getAuth = (empId: number, taskId: number) => auths.find((a) => a.employeeId === empId && a.taskId === taskId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{t("tasks.title")}</h1>
        <Button onClick={() => setCreateOpen(true)} data-testid="btn-add-task"><Plus className="w-4 h-4 me-1" />{t("tasks.add")}</Button>
      </div>

      {tasks.length === 0 ? (
        <Card><CardContent className="p-12 text-center text-muted-foreground">No tasks defined yet.</CardContent></Card>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="text-xs min-w-full">
              <thead className="bg-muted">
                <tr>
                  <th className="p-2 text-start sticky start-0 bg-muted z-10 min-w-48">{t("compliance.employee")}</th>
                  {tasks.map((task) => (
                    <th key={task.id} className="p-2 text-start min-w-40">
                      <div className="font-semibold">{language === "ar" ? task.nameAr : task.nameEn}</div>
                      <div className="text-[10px]"><Badge variant="outline">{task.riskLevel}</Badge></div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {employees.map((e: any) => (
                  <tr key={e.id} className="border-t" data-testid={`auth-row-${e.id}`}>
                    <td className="p-2 sticky start-0 bg-card z-10 font-medium">
                      {language === "ar" ? e.fullNameAr : e.fullName}
                      <div className="text-[10px] text-muted-foreground">{e.employeeNumber}</div>
                    </td>
                    {tasks.map((task) => {
                      const a = getAuth(e.id, task.id);
                      return (
                        <td key={task.id} className="p-2">
                          {a ? (
                            <div className="space-y-1">
                              <Badge className={STATUS_BADGE[a.status]}>{a.status}</Badge>
                              <div className="flex gap-1">
                                {a.status === "Suspended" ? (
                                  <Button size="sm" variant="ghost" onClick={() => reactivate.mutate(a.id)}><LockOpen className="w-3 h-3" /></Button>
                                ) : (
                                  <Button size="sm" variant="ghost" onClick={() => {
                                    const reason = prompt(t("tasks.suspendReason")); if (reason) suspend.mutate({ id: a.id, reason });
                                  }}><Lock className="w-3 h-3" /></Button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => setAuth.mutate({ employeeId: e.id, taskId: task.id, status: "Authorized" })} data-testid={`auth-${e.id}-${task.id}`}>
                              {t("tasks.authorize")}
                            </Button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("tasks.add")}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Name (EN)</Label><Input value={form.nameEn ?? ""} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} data-testid="input-task-en" /></div>
            <div><Label>Name (AR)</Label><Input value={form.nameAr ?? ""} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} dir="rtl" /></div>
            <div>
              <Label>{t("video.field.dept")}</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={form.departmentId ?? ""} onChange={(e) => setForm({ ...form, departmentId: e.target.value ? Number(e.target.value) : null })}>
                <option value="">All</option>
                {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <Label>Risk Level</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={form.riskLevel} onChange={(e) => setForm({ ...form, riskLevel: e.target.value })}>
                <option>Low</option><option>Medium</option><option>High</option><option>Critical</option>
              </select>
            </div>
            <div className="col-span-2">
              <Label>Required Training Plans</Label>
              <select multiple className="w-full h-32 border rounded px-2 bg-background" value={form.requiredPlanIds.map(String)}
                onChange={(e) => setForm({ ...form, requiredPlanIds: Array.from(e.target.selectedOptions).map((o) => Number(o.value)) })}>
                {plans.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>{t("action.cancel")}</Button>
            <Button onClick={() => create.mutate(form)} data-testid="btn-save-task">{t("action.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
