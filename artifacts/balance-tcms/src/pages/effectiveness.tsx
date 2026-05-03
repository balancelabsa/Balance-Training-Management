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

const RESULT_BADGE: Record<string, string> = {
  Effective: "bg-green-600 text-white", "Partially Effective": "bg-yellow-500 text-black", "Not Effective": "bg-red-600 text-white",
};

export default function EffectivenessPage() {
  const t = useT();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [evalDlg, setEvalDlg] = useState<any>(null);
  const [form, setForm] = useState<any>({});

  const { data: rows = [] } = useQuery<any[]>({ queryKey: ["effectiveness"], queryFn: () => apiGet("/api/training-effectiveness") });
  const { data: lookups } = useQuery<any>({ queryKey: ["lookups"], queryFn: () => apiGet("/api/lookups/all") });
  const empName = (id: number) => lookups?.employees?.find((e: any) => e.id === id)?.fullName ?? "?";
  const planName = (id: number) => lookups?.plans?.find((p: any) => p.id === id)?.name ?? "?";

  const create = useMutation({ mutationFn: (b: any) => apiPost("/api/training-effectiveness", b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["effectiveness"] }); setOpen(false); toast({ title: "Scheduled" }); } });
  const update = useMutation({ mutationFn: ({ id, b }: any) => apiPatch(`/api/training-effectiveness/${id}`, b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["effectiveness"] }); setEvalDlg(null); toast({ title: "Saved" }); } });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{t("eff.title")}</h1>
        <Button onClick={() => { setForm({ status: "Scheduled" }); setOpen(true); }} data-testid="btn-add-eff"><Plus className="w-4 h-4 me-1" />{t("eff.add")}</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          {rows.length === 0 ? <div className="p-12 text-center text-muted-foreground">None scheduled.</div> :
          <table className="w-full text-sm">
            <thead className="bg-muted"><tr><th className="p-3 text-start">{t("compliance.employee")}</th><th className="p-3 text-start">{t("nav.trainingPlans")}</th><th className="p-3 text-start">Scheduled</th><th className="p-3 text-start">{t("eff.before")}/{t("eff.after")}</th><th className="p-3 text-start">{t("eff.result")}</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-3">{empName(r.employeeId)}</td>
                  <td className="p-3">{planName(r.planId)}</td>
                  <td className="p-3">{r.scheduledFor ?? "—"}</td>
                  <td className="p-3">{r.errorsBefore ?? "—"} / {r.errorsAfter ?? "—"}</td>
                  <td className="p-3">{r.result ? <Badge className={RESULT_BADGE[r.result]}>{r.result}</Badge> : <Badge variant="secondary">{r.status}</Badge>}</td>
                  <td className="p-3"><Button size="sm" variant="outline" onClick={() => { setForm(r); setEvalDlg(r); }}>Evaluate</Button></td>
                </tr>
              ))}
            </tbody>
          </table>}
        </CardContent>
      </Card>

      <Dialog open={open || !!evalDlg} onOpenChange={(o) => { if (!o) { setOpen(false); setEvalDlg(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{evalDlg ? "Evaluate" : t("eff.add")}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t("compliance.employee")}</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={form.employeeId ?? ""} onChange={(e) => setForm({ ...form, employeeId: Number(e.target.value) })} disabled={!!evalDlg}>
                <option value="">—</option>{lookups?.employees?.map((e: any) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
              </select>
            </div>
            <div><Label>{t("nav.trainingPlans")}</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={form.planId ?? ""} onChange={(e) => setForm({ ...form, planId: Number(e.target.value) })} disabled={!!evalDlg}>
                <option value="">—</option>{lookups?.plans?.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div><Label>Scheduled for</Label><Input type="date" value={form.scheduledFor ?? ""} onChange={(e) => setForm({ ...form, scheduledFor: e.target.value })} /></div>
            <div><Label>Evaluator</Label><Input value={form.evaluatorName ?? ""} onChange={(e) => setForm({ ...form, evaluatorName: e.target.value })} /></div>
            {evalDlg && <>
              <div><Label>{t("eff.before")}</Label><Input type="number" value={form.errorsBefore ?? ""} onChange={(e) => setForm({ ...form, errorsBefore: Number(e.target.value) })} /></div>
              <div><Label>{t("eff.after")}</Label><Input type="number" value={form.errorsAfter ?? ""} onChange={(e) => setForm({ ...form, errorsAfter: Number(e.target.value) })} /></div>
              <div className="col-span-2"><Label>{t("eff.result")}</Label>
                <select className="w-full h-9 border rounded px-2 bg-background" value={form.result ?? ""} onChange={(e) => setForm({ ...form, result: e.target.value })}>
                  <option value="">—</option><option>Effective</option><option>Partially Effective</option><option>Not Effective</option>
                </select>
              </div>
            </>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOpen(false); setEvalDlg(null); }}>{t("action.cancel")}</Button>
            <Button onClick={() => evalDlg ? update.mutate({ id: evalDlg.id, b: form }) : create.mutate(form)} data-testid="btn-save-eff">{t("action.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
