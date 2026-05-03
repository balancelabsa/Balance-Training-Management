import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, FileSignature, Upload, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Sop {
  id: number; documentNumber: string; titleEn: string; titleAr: string; version: string;
  effectiveDate: string | null; nextReviewDate: string | null; ownerName: string | null;
  fileUrl: string | null; status: string;
  signatureRequired: boolean; examRequired: boolean; retrainOnNewVersion: boolean;
  departmentId: number | null;
}

export default function SopsPage() {
  const t = useT();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [dialog, setDialog] = useState<{ mode: "create" | "version" | "assign"; sop?: Sop } | null>(null);

  const { data: sops = [] } = useQuery<Sop[]>({ queryKey: ["sops"], queryFn: () => apiGet("/api/sops") });
  const { data: lookups } = useQuery<any>({ queryKey: ["lookups"], queryFn: () => apiGet("/api/lookups/all") });
  const employees = lookups?.employees ?? [];
  const departments = lookups?.departments ?? [];

  const create = useMutation({
    mutationFn: (b: any) => apiPost("/api/sops", b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["sops"] }); setDialog(null); toast({ title: "SOP created" }); },
  });
  const version = useMutation({
    mutationFn: ({ id, b }: any) => apiPost(`/api/sops/${id}/new-version`, b),
    onSuccess: (data: any) => {
      qc.invalidateQueries({ queryKey: ["sops"] }); setDialog(null);
      toast({ title: "New version published", description: `${data.reassignedCount} employees reassigned` });
    },
  });
  const assign = useMutation({
    mutationFn: ({ id, employeeIds }: any) => apiPost(`/api/sops/${id}/assign`, { employeeIds }),
    onSuccess: (data: any) => {
      qc.invalidateQueries({ queryKey: ["sops"] }); setDialog(null);
      toast({ title: `Assigned to ${data.assigned} employees` });
    },
  });

  const [form, setForm] = useState<any>({});
  const [selectedEmps, setSelectedEmps] = useState<Set<number>>(new Set());

  const openCreate = () => { setForm({ documentNumber: "", titleEn: "", titleAr: "", version: "1.0", signatureRequired: true, retrainOnNewVersion: true }); setDialog({ mode: "create" }); };
  const openVersion = (sop: Sop) => { setForm({ version: incrementVersion(sop.version), fileUrl: sop.fileUrl ?? "" }); setDialog({ mode: "version", sop }); };
  const openAssign = (sop: Sop) => { setSelectedEmps(new Set()); setDialog({ mode: "assign", sop }); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{t("sop.title")}</h1>
        </div>
        <Button onClick={openCreate} data-testid="btn-add-sop"><Plus className="w-4 h-4 me-2" />{t("sop.add")}</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr className="text-start">
                <th className="p-3 text-start">{t("sop.documentNumber")}</th>
                <th className="p-3 text-start">{t("video.col.title")}</th>
                <th className="p-3 text-start">{t("sop.version")}</th>
                <th className="p-3 text-start">{t("sop.effective")}</th>
                <th className="p-3 text-start">{t("sop.nextReview")}</th>
                <th className="p-3 text-start">{t("sop.owner")}</th>
                <th className="p-3 text-start">{t("video.col.status")}</th>
                <th className="p-3 text-start">{t("video.col.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {sops.map((s) => (
                <tr key={s.id} className="border-t" data-testid={`sop-row-${s.id}`}>
                  <td className="p-3 font-mono text-xs">{s.documentNumber}</td>
                  <td className="p-3">{s.titleEn}<div className="text-xs text-muted-foreground">{s.titleAr}</div></td>
                  <td className="p-3"><Badge variant="outline">{s.version}</Badge></td>
                  <td className="p-3">{s.effectiveDate ?? "—"}</td>
                  <td className="p-3">{s.nextReviewDate ?? "—"}</td>
                  <td className="p-3">{s.ownerName ?? "—"}</td>
                  <td className="p-3"><Badge>{s.status}</Badge></td>
                  <td className="p-3 space-x-1 rtl:space-x-reverse">
                    {s.fileUrl && <a href={s.fileUrl} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="w-4 h-4" /></Button></a>}
                    <Button size="sm" variant="outline" onClick={() => openAssign(s)} data-testid={`btn-assign-${s.id}`}><FileSignature className="w-4 h-4 me-1" />{t("sop.assign")}</Button>
                    <Button size="sm" variant="outline" onClick={() => openVersion(s)} data-testid={`btn-version-${s.id}`}><Upload className="w-4 h-4 me-1" />{t("sop.uploadVersion")}</Button>
                  </td>
                </tr>
              ))}
              {sops.length === 0 && (
                <tr><td colSpan={8} className="p-12 text-center text-muted-foreground">{t("sop.empty")}</td></tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={dialog?.mode === "create"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{t("sop.add")}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t("sop.documentNumber")}</Label><Input value={form.documentNumber ?? ""} onChange={(e) => setForm({ ...form, documentNumber: e.target.value })} data-testid="input-docnum" /></div>
            <div><Label>{t("sop.version")}</Label><Input value={form.version ?? ""} onChange={(e) => setForm({ ...form, version: e.target.value })} /></div>
            <div><Label>{t("video.field.titleEn")}</Label><Input value={form.titleEn ?? ""} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} data-testid="input-titleEn" /></div>
            <div><Label>{t("video.field.titleAr")}</Label><Input value={form.titleAr ?? ""} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} dir="rtl" /></div>
            <div><Label>{t("sop.effective")}</Label><Input type="date" value={form.effectiveDate ?? ""} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} /></div>
            <div><Label>{t("sop.nextReview")}</Label><Input type="date" value={form.nextReviewDate ?? ""} onChange={(e) => setForm({ ...form, nextReviewDate: e.target.value })} /></div>
            <div><Label>{t("sop.owner")}</Label><Input value={form.ownerName ?? ""} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} /></div>
            <div>
              <Label>{t("video.field.dept")}</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={form.departmentId ?? ""} onChange={(e) => setForm({ ...form, departmentId: e.target.value ? Number(e.target.value) : null })}>
                <option value="">—</option>
                {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="col-span-2"><Label>{t("sop.fileUrl")}</Label><Input value={form.fileUrl ?? ""} onChange={(e) => setForm({ ...form, fileUrl: e.target.value })} placeholder="https://drive.google.com/..." /></div>
            <label className="flex items-center gap-2"><Checkbox checked={form.signatureRequired ?? true} onCheckedChange={(v) => setForm({ ...form, signatureRequired: !!v })} /> {t("sop.signRequired")}</label>
            <label className="flex items-center gap-2"><Checkbox checked={form.examRequired ?? false} onCheckedChange={(v) => setForm({ ...form, examRequired: !!v })} /> {t("sop.examRequired")}</label>
            <label className="flex items-center gap-2"><Checkbox checked={form.retrainOnNewVersion ?? true} onCheckedChange={(v) => setForm({ ...form, retrainOnNewVersion: !!v })} /> {t("sop.retrainOnNew")}</label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>{t("action.cancel")}</Button>
            <Button onClick={() => create.mutate(form)} disabled={create.isPending} data-testid="btn-save-sop">{t("action.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog?.mode === "version"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("sop.uploadVersion")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>{t("sop.version")}</Label><Input value={form.version ?? ""} onChange={(e) => setForm({ ...form, version: e.target.value })} /></div>
            <div><Label>{t("sop.fileUrl")}</Label><Input value={form.fileUrl ?? ""} onChange={(e) => setForm({ ...form, fileUrl: e.target.value })} /></div>
            <div className="text-sm text-muted-foreground">{t("sop.retrainOnNew")} — {dialog?.sop?.retrainOnNewVersion ? "ON" : "OFF"}</div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>{t("action.cancel")}</Button>
            <Button onClick={() => version.mutate({ id: dialog?.sop?.id, b: form })}>{t("action.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog?.mode === "assign"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{t("sop.assign")}: {dialog?.sop?.titleEn}</DialogTitle></DialogHeader>
          <div className="max-h-96 overflow-y-auto border rounded p-2 space-y-1">
            {employees.map((e: any) => (
              <label key={e.id} className="flex items-center gap-2 px-2 py-1 hover:bg-muted rounded cursor-pointer">
                <Checkbox checked={selectedEmps.has(e.id)} onCheckedChange={(v) => {
                  const ns = new Set(selectedEmps); v ? ns.add(e.id) : ns.delete(e.id); setSelectedEmps(ns);
                }} />
                <span>{e.fullName}</span>
                <span className="text-xs text-muted-foreground">{e.employeeNumber}</span>
              </label>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>{t("action.cancel")}</Button>
            <Button onClick={() => assign.mutate({ id: dialog?.sop?.id, employeeIds: Array.from(selectedEmps) })} disabled={selectedEmps.size === 0} data-testid="btn-confirm-assign">{t("video.assign.confirm")} ({selectedEmps.size})</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function incrementVersion(v: string) {
  const p = v.split(".");
  p[p.length - 1] = String(parseInt(p[p.length - 1] || "0") + 1);
  return p.join(".");
}
