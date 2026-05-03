import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const REASONS = ["Data Entry Error", "Sample Rejection Error", "SOP Deviation", "Customer Complaint", "Failed Competency", "Failed Exam", "QC Error", "Device Misuse", "Safety Incident", "Repeated Mistake", "LIS Workflow Error", "Result Reporting Error", "Critical Value Handling Error", "Patient Identification Error"];

const RISK_BADGE: Record<string, string> = {
  Critical: "bg-red-600 text-white", High: "bg-orange-500 text-white",
  Medium: "bg-yellow-500 text-black", Low: "bg-blue-400 text-white",
};

export default function CorrectivePage() {
  const t = useT();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<any>({ riskLevel: "Medium", reason: REASONS[0] });

  const { data: triggers = [] } = useQuery<any[]>({ queryKey: ["corrective"], queryFn: () => apiGet("/api/corrective-triggers") });
  const { data: lookups } = useQuery<any>({ queryKey: ["lookups"], queryFn: () => apiGet("/api/lookups/all") });
  const employees = lookups?.employees ?? [];
  const plans = lookups?.plans ?? [];
  const empName = (id: number) => employees.find((e: any) => e.id === id)?.fullName ?? "?";

  const create = useMutation({ mutationFn: (b: any) => apiPost("/api/corrective-triggers", b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["corrective"] }); setOpen(false); toast({ title: "Trigger created" }); } });
  const update = useMutation({ mutationFn: ({ id, b }: any) => apiPatch(`/api/corrective-triggers/${id}`, b),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["corrective"] }) });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{t("corr.title")}</h1>
        <Button onClick={() => setOpen(true)} data-testid="btn-add-corrective"><Plus className="w-4 h-4 me-1" />{t("corr.add")}</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          {triggers.length === 0 ? <div className="p-12 text-center text-muted-foreground">No triggers.</div> :
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr><th className="p-3 text-start">{t("compliance.employee")}</th><th className="p-3 text-start">{t("corr.reason")}</th><th className="p-3 text-start">{t("gap.risk")}</th><th className="p-3 text-start">{t("corr.action")}</th><th className="p-3 text-start">{t("corr.execStatus")}</th><th></th></tr>
            </thead>
            <tbody>
              {triggers.map((tr) => (
                <tr key={tr.id} className="border-t" data-testid={`corr-${tr.id}`}>
                  <td className="p-3">{empName(tr.employeeId)}</td>
                  <td className="p-3">{tr.reason}</td>
                  <td className="p-3"><Badge className={RISK_BADGE[tr.riskLevel]}>{tr.riskLevel}</Badge></td>
                  <td className="p-3 text-muted-foreground">{tr.actionRequired ?? "—"}</td>
                  <td className="p-3"><Badge variant={tr.executionStatus === "Closed" ? "default" : "secondary"}>{tr.executionStatus}</Badge></td>
                  <td className="p-3">
                    {tr.executionStatus !== "Closed" && (
                      <Button size="sm" variant="outline" onClick={() => update.mutate({ id: tr.id, b: { executionStatus: "Closed", retrainingResult: "Passed" } })}>Close</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("corr.add")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>{t("compliance.employee")}</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={form.employeeId ?? ""} onChange={(e) => setForm({ ...form, employeeId: Number(e.target.value) })} data-testid="select-corr-emp">
                <option value="">—</option>{employees.map((e: any) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
              </select>
            </div>
            <div>
              <Label>{t("corr.reason")}</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}>
                {REASONS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>{t("gap.risk")}</Label>
                <select className="w-full h-9 border rounded px-2 bg-background" value={form.riskLevel} onChange={(e) => setForm({ ...form, riskLevel: e.target.value })}>
                  <option>Low</option><option>Medium</option><option>High</option><option>Critical</option>
                </select>
              </div>
              <div><Label>Recommended Plan</Label>
                <select className="w-full h-9 border rounded px-2 bg-background" value={form.recommendedPlanId ?? ""} onChange={(e) => setForm({ ...form, recommendedPlanId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">—</option>{plans.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div><Label>Due date</Label><Input type="date" value={form.dueDate ?? ""} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></div>
            </div>
            <div><Label>{t("corr.action")}</Label><Input value={form.actionRequired ?? ""} onChange={(e) => setForm({ ...form, actionRequired: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("action.cancel")}</Button>
            <Button onClick={() => create.mutate(form)} disabled={!form.employeeId} data-testid="btn-save-corr">{t("action.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
