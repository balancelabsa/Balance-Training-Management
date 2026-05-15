import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch } from "@/lib/api";
import { useT, useLanguage } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Plus, Check, UserPlus, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { VersionHistoryDialog, HistoryButton } from "@/components/VersionHistoryDialog";
import { EditReasonField } from "@/components/EditReasonField";

export default function OnboardingPage() {
  const t = useT();
  const { language } = useLanguage();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [tplDialog, setTplDialog] = useState(false);
  const [assignDialog, setAssignDialog] = useState<any>(null);
  const [tplForm, setTplForm] = useState<any>({ items: [] });
  const [newItem, setNewItem] = useState<any>({ titleEn: "", titleAr: "", kind: "Video", mandatory: true });
  const [editingTpl, setEditingTpl] = useState<any | null>(null);
  const [editReason, setEditReason] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [historyId, setHistoryId] = useState<number | null>(null);
  const ar = language === "ar";

  const { data: templates = [] } = useQuery<any[]>({ queryKey: ["onb-templates"], queryFn: () => apiGet("/api/onboarding-templates") });
  const { data: progress = [] } = useQuery<any[]>({ queryKey: ["onb-progress"], queryFn: () => apiGet("/api/employee-onboarding") });
  const { data: lookups } = useQuery<any>({ queryKey: ["lookups"], queryFn: () => apiGet("/api/lookups/all") });
  const employees = lookups?.employees ?? [];
  const departments = lookups?.departments ?? [];
  const jobs = lookups?.jobTitles ?? [];

  const createTpl = useMutation({ mutationFn: (b: any) => apiPost("/api/onboarding-templates", b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["onb-templates"] }); setTplDialog(false); toast({ title: "Template created" }); } });
  const startOnb = useMutation({ mutationFn: (b: any) => apiPost("/api/employee-onboarding", b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["onb-progress"] }); setAssignDialog(null); toast({ title: "Onboarding started" }); } });
  const updateItem = useMutation({ mutationFn: ({ id, idx }: any) => apiPatch(`/api/employee-onboarding/${id}/item/${idx}`, { status: "Completed" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onb-progress"] }) });
  const updateTpl = useMutation({
    mutationFn: (b: any) => apiPatch(`/api/onboarding-templates/${editingTpl.id}`, b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["onb-templates"] }); setEditingTpl(null); toast({ title: ar ? "تم الحفظ" : "Saved" }); },
    onError: (e: any) => setEditError(e?.message || (ar ? "تعذر التحديث" : "Update failed")),
  });
  // A template is considered "in use" if any progress row references it.
  const isTplInUse = (tplId: number) => progress.some((p: any) => p.templateId === tplId);
  const submitTplEdit = () => {
    setEditError(null);
    const requireReason = isTplInUse(editingTpl.id);
    if (requireReason && editReason.trim().length < 5) {
      setEditError(ar ? "يلزم سبب التعديل (5 أحرف على الأقل)" : "Edit reason (5+ chars) is required");
      return;
    }
    updateTpl.mutate({
      nameEn: editingTpl.nameEn, nameAr: editingTpl.nameAr,
      departmentId: editingTpl.departmentId, jobTitleId: editingTpl.jobTitleId,
      items: editingTpl.items, active: editingTpl.active,
      ...(requireReason ? { editReason: editReason.trim() } : {}),
    });
  };

  const empById = (id: number) => employees.find((e: any) => e.id === id);
  const tplById = (id: number) => templates.find((t) => t.id === id);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t("onb.title")}</h1>

      <Tabs defaultValue="monitor">
        <TabsList>
          <TabsTrigger value="monitor">{t("onb.monitor")}</TabsTrigger>
          <TabsTrigger value="templates">{t("onb.templates")}</TabsTrigger>
        </TabsList>

        <TabsContent value="monitor" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setAssignDialog({})}><UserPlus className="w-4 h-4 me-1" />{t("onb.assign")}</Button>
          </div>
          {progress.length === 0 ? (
            <Card><CardContent className="p-12 text-center text-muted-foreground">No onboarding in progress.</CardContent></Card>
          ) : progress.map((p) => {
            const emp = empById(p.employeeId);
            const tpl = tplById(p.templateId);
            const completed = p.itemStates?.filter((s: any) => s.status === "Completed").length ?? 0;
            const total = p.itemStates?.length ?? 1;
            const pct = Math.round((completed / total) * 100);
            const days = Math.floor((Date.now() - new Date(emp?.hireDate ?? p.startedAt).getTime()) / 86400000);
            return (
              <Card key={p.id} data-testid={`onb-${p.id}`}>
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="font-semibold">{emp?.fullName}</h3>
                      <div className="text-xs text-muted-foreground">{tpl?.nameEn} • {t("onb.daysSinceHire")}: {days}</div>
                    </div>
                    <div className="text-end">
                      <Badge className={p.status === "Completed" ? "bg-green-600" : "bg-blue-500"}>{p.status === "Completed" ? t("onb.readyForWork") : `${pct}% ${t("onb.progress")}`}</Badge>
                    </div>
                  </div>
                  <div className="w-full bg-muted h-2 rounded mb-3"><div className="bg-primary h-2 rounded" style={{ width: `${pct}%` }} /></div>
                  <div className="space-y-1">
                    {tpl?.items?.map((it: any, idx: number) => {
                      const state = p.itemStates?.find((s: any) => s.index === idx);
                      const done = state?.status === "Completed";
                      return (
                        <div key={idx} className="flex items-center justify-between text-sm py-1 border-b last:border-0">
                          <div className="flex items-center gap-2">
                            <Check className={`w-4 h-4 ${done ? "text-green-600" : "text-gray-300"}`} />
                            <span className={done ? "line-through text-muted-foreground" : ""}>{language === "ar" ? it.titleAr : it.titleEn}</span>
                            {it.mandatory && <Badge variant="outline" className="text-[10px]">Mandatory</Badge>}
                          </div>
                          {!done && (
                            <Button size="sm" variant="ghost" onClick={() => updateItem.mutate({ id: p.id, idx })} data-testid={`mark-${p.id}-${idx}`}>{t("onb.markComplete")}</Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => { setTplForm({ items: [] }); setTplDialog(true); }}><Plus className="w-4 h-4 me-1" />{t("onb.addTemplate")}</Button>
          </div>
          {templates.map((tpl) => (
            <Card key={tpl.id}>
              <CardContent className="p-4">
                <div className="flex justify-between mb-2 items-start">
                  <h3 className="font-semibold">{tpl.nameEn}</h3>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{tpl.items?.length ?? 0} items</Badge>
                    <button type="button" onClick={() => { setEditingTpl({ ...tpl, items: [...(tpl.items ?? [])] }); setEditReason(""); setEditError(null); }} className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted" data-testid={`btn-edit-tpl-${tpl.id}`}>
                      <Pencil className="w-4 h-4" />
                    </button>
                    <HistoryButton module="onboardingTemplates" entityId={tpl.id} onOpen={setHistoryId} />
                  </div>
                </div>
                <ul className="text-sm space-y-1 list-disc ms-5">
                  {tpl.items?.map((it: any, i: number) => (
                    <li key={i}>{it.titleEn} <span className="text-xs text-muted-foreground">({it.kind}{it.mandatory ? " • required" : ""})</span></li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      <Dialog open={tplDialog} onOpenChange={setTplDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{t("onb.addTemplate")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Name (EN)</Label><Input value={tplForm.nameEn ?? ""} onChange={(e) => setTplForm({ ...tplForm, nameEn: e.target.value })} data-testid="input-tpl-en" /></div>
              <div><Label>Name (AR)</Label><Input value={tplForm.nameAr ?? ""} onChange={(e) => setTplForm({ ...tplForm, nameAr: e.target.value })} dir="rtl" /></div>
              <div>
                <Label>{t("video.field.dept")}</Label>
                <select className="w-full h-9 border rounded px-2 bg-background" value={tplForm.departmentId ?? ""} onChange={(e) => setTplForm({ ...tplForm, departmentId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">—</option>{departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <Label>Job Title</Label>
                <select className="w-full h-9 border rounded px-2 bg-background" value={tplForm.jobTitleId ?? ""} onChange={(e) => setTplForm({ ...tplForm, jobTitleId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">—</option>{jobs.map((j: any) => <option key={j.id} value={j.id}>{j.name}</option>)}
                </select>
              </div>
            </div>
            <div className="border-t pt-3">
              <Label>Items ({tplForm.items?.length ?? 0})</Label>
              <ul className="space-y-1 mb-2">
                {tplForm.items?.map((it: any, i: number) => (
                  <li key={i} className="text-sm flex justify-between border rounded p-2">
                    <span>{it.titleEn} <span className="text-xs text-muted-foreground">({it.kind})</span></span>
                    <Button size="sm" variant="ghost" onClick={() => setTplForm({ ...tplForm, items: tplForm.items.filter((_: any, j: number) => j !== i) })}>×</Button>
                  </li>
                ))}
              </ul>
              <div className="grid grid-cols-4 gap-2">
                <Input placeholder="Title EN" value={newItem.titleEn} onChange={(e) => setNewItem({ ...newItem, titleEn: e.target.value })} />
                <Input placeholder="Title AR" value={newItem.titleAr} onChange={(e) => setNewItem({ ...newItem, titleAr: e.target.value })} dir="rtl" />
                <select className="h-9 border rounded px-2 bg-background" value={newItem.kind} onChange={(e) => setNewItem({ ...newItem, kind: e.target.value })}>
                  <option>Video</option><option>SOP</option><option>Exam</option><option>Competency</option><option>Approval</option>
                </select>
                <Button onClick={() => { if (newItem.titleEn) { setTplForm({ ...tplForm, items: [...(tplForm.items ?? []), newItem] }); setNewItem({ titleEn: "", titleAr: "", kind: "Video", mandatory: true }); } }}>Add</Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTplDialog(false)}>{t("action.cancel")}</Button>
            <Button onClick={() => createTpl.mutate(tplForm)} data-testid="btn-save-tpl">{t("action.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingTpl} onOpenChange={(o) => !o && setEditingTpl(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{ar ? "تعديل قالب التهيئة" : "Edit onboarding template"}</DialogTitle></DialogHeader>
          {editingTpl && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Name (EN)</Label><Input value={editingTpl.nameEn ?? ""} onChange={(e) => setEditingTpl({ ...editingTpl, nameEn: e.target.value })} data-testid="input-edit-tpl-en" /></div>
                <div><Label>Name (AR)</Label><Input value={editingTpl.nameAr ?? ""} onChange={(e) => setEditingTpl({ ...editingTpl, nameAr: e.target.value })} dir="rtl" /></div>
                <div>
                  <Label>{t("video.field.dept")}</Label>
                  <select className="w-full h-9 border rounded px-2 bg-background" value={editingTpl.departmentId ?? ""} onChange={(e) => setEditingTpl({ ...editingTpl, departmentId: e.target.value ? Number(e.target.value) : null })}>
                    <option value="">—</option>{departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Job Title</Label>
                  <select className="w-full h-9 border rounded px-2 bg-background" value={editingTpl.jobTitleId ?? ""} onChange={(e) => setEditingTpl({ ...editingTpl, jobTitleId: e.target.value ? Number(e.target.value) : null })}>
                    <option value="">—</option>{jobs.map((j: any) => <option key={j.id} value={j.id}>{j.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="border-t pt-3">
                <Label>Items ({editingTpl.items?.length ?? 0})</Label>
                <ul className="space-y-1 mb-2">
                  {editingTpl.items?.map((it: any, i: number) => (
                    <li key={i} className="text-sm flex justify-between border rounded p-2">
                      <span>{it.titleEn} <span className="text-xs text-muted-foreground">({it.kind})</span></span>
                      <Button size="sm" variant="ghost" onClick={() => setEditingTpl({ ...editingTpl, items: editingTpl.items.filter((_: any, j: number) => j !== i) })}>×</Button>
                    </li>
                  ))}
                </ul>
                <div className="grid grid-cols-4 gap-2">
                  <Input placeholder="Title EN" value={newItem.titleEn} onChange={(e) => setNewItem({ ...newItem, titleEn: e.target.value })} />
                  <Input placeholder="Title AR" value={newItem.titleAr} onChange={(e) => setNewItem({ ...newItem, titleAr: e.target.value })} dir="rtl" />
                  <select className="h-9 border rounded px-2 bg-background" value={newItem.kind} onChange={(e) => setNewItem({ ...newItem, kind: e.target.value })}>
                    <option>Video</option><option>SOP</option><option>Exam</option><option>Competency</option><option>Approval</option>
                  </select>
                  <Button onClick={() => { if (newItem.titleEn) { setEditingTpl({ ...editingTpl, items: [...(editingTpl.items ?? []), newItem] }); setNewItem({ titleEn: "", titleAr: "", kind: "Video", mandatory: true }); } }}>Add</Button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <EditReasonField
                  value={editReason} onChange={setEditReason}
                  required={isTplInUse(editingTpl.id)}
                  statusLabel={ar ? "قيد الاستخدام" : "in use"}
                />
              </div>
            </div>
          )}
          {editError && <p className="text-sm text-destructive">{editError}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingTpl(null)}>{t("action.cancel")}</Button>
            <Button onClick={submitTplEdit} disabled={updateTpl.isPending} data-testid="btn-update-tpl">{t("action.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <VersionHistoryDialog
        open={historyId != null}
        onClose={() => setHistoryId(null)}
        module="onboardingTemplates"
        entityId={historyId}
      />

      <Dialog open={!!assignDialog} onOpenChange={(o) => !o && setAssignDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("onb.assign")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>{t("compliance.employee")}</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={assignDialog?.employeeId ?? ""} onChange={(e) => setAssignDialog({ ...assignDialog, employeeId: Number(e.target.value) })}>
                <option value="">—</option>
                {employees.map((e: any) => <option key={e.id} value={e.id}>{e.fullName} ({e.employeeNumber})</option>)}
              </select>
            </div>
            <div>
              <Label>Template</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={assignDialog?.templateId ?? ""} onChange={(e) => setAssignDialog({ ...assignDialog, templateId: Number(e.target.value) })}>
                <option value="">—</option>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.nameEn}</option>)}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDialog(null)}>{t("action.cancel")}</Button>
            <Button onClick={() => startOnb.mutate(assignDialog)} disabled={!assignDialog?.employeeId || !assignDialog?.templateId} data-testid="btn-start-onb">{t("onb.assign")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
