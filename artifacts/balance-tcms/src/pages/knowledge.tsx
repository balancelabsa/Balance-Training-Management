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
import { Plus, ExternalLink, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { VersionHistoryDialog, HistoryButton } from "@/components/VersionHistoryDialog";
import { EditReasonField } from "@/components/EditReasonField";

const TYPES = ["Video", "PDF", "PowerPoint", "ExternalLink", "SOP", "Policy", "WorkInstruction", "QualityForm", "DeviceManual", "ExamTemplate", "CompetencyTemplate", "General"];
const STATUSES = ["Draft", "Published", "Archived"];

export default function KnowledgePage() {
  const t = useT();
  const { language } = useLanguage();
  const ar = language === "ar";
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [historyId, setHistoryId] = useState<number | null>(null);
  const [form, setForm] = useState<any>({ assetType: "PDF", version: "1.0" });
  const [editReason, setEditReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data: assets = [] } = useQuery<any[]>({ queryKey: ["knowledge"], queryFn: () => apiGet("/api/knowledge-assets") });
  const { data: lookups } = useQuery<any>({ queryKey: ["lookups"], queryFn: () => apiGet("/api/lookups/all") });
  const create = useMutation({
    mutationFn: (b: any) => apiPost("/api/knowledge-assets", b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge"] }); setOpen(false); toast({ title: ar ? "تمت الإضافة" : "Asset added" }); },
  });
  const update = useMutation({
    mutationFn: (b: any) => apiPatch(`/api/knowledge-assets/${editing.id}`, b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge"] }); setEditing(null); toast({ title: ar ? "تم الحفظ" : "Saved" }); },
    onError: (e: any) => setError(e?.message || (ar ? "تعذر التحديث" : "Update failed")),
  });

  const startEdit = (a: any) => { setEditing(a); setEditReason(""); setError(null); };
  const submitEdit = () => {
    setError(null);
    const requireReason = editing.status === "Published";
    if (requireReason && editReason.trim().length < 5) {
      setError(ar ? "يلزم سبب التعديل (5 أحرف على الأقل)" : "Edit reason (5+ chars) is required");
      return;
    }
    update.mutate({
      titleEn: editing.titleEn, titleAr: editing.titleAr,
      assetType: editing.assetType, version: editing.version,
      fileUrl: editing.fileUrl, ownerName: editing.ownerName,
      departmentId: editing.departmentId, status: editing.status,
      ...(requireReason ? { editReason: editReason.trim() } : {}),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{t("kn.title")}</h1>
        <Button onClick={() => { setForm({ assetType: "PDF", version: "1.0" }); setOpen(true); }} data-testid="btn-add-knowledge"><Plus className="w-4 h-4 me-1" />{t("kn.add")}</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          {assets.length === 0 ? <div className="p-12 text-center text-muted-foreground">No assets yet.</div> :
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-3 text-start">{t("video.col.title")}</th>
                <th className="p-3 text-start">{t("kn.assetType")}</th>
                <th className="p-3 text-start">{t("sop.version")}</th>
                <th className="p-3 text-start">{t("video.col.status")}</th>
                <th className="p-3 text-end">{t("label.actions") || "Actions"}</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((a) => (
                <tr key={a.id} className="border-t">
                  <td className="p-3">{a.titleEn}<div className="text-xs text-muted-foreground">{a.titleAr}</div></td>
                  <td className="p-3"><Badge variant="outline">{a.assetType}</Badge></td>
                  <td className="p-3">{a.version}</td>
                  <td className="p-3"><Badge>{a.status}</Badge></td>
                  <td className="p-3 text-end">
                    <div className="inline-flex items-center gap-1">
                      {a.fileUrl && <a href={a.fileUrl} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="w-4 h-4" /></Button></a>}
                      <button type="button" onClick={() => startEdit(a)} className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted" data-testid={`btn-edit-kn-${a.id}`}>
                        <Pencil className="w-4 h-4" />
                      </button>
                      <HistoryButton module="knowledgeAssets" entityId={a.id} onOpen={setHistoryId} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("kn.add")}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Title (EN)</Label><Input value={form.titleEn ?? ""} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} data-testid="input-kn-en" /></div>
            <div><Label>Title (AR)</Label><Input value={form.titleAr ?? ""} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} dir="rtl" /></div>
            <div>
              <Label>{t("kn.assetType")}</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={form.assetType} onChange={(e) => setForm({ ...form, assetType: e.target.value })}>
                {TYPES.map((tk) => <option key={tk}>{tk}</option>)}
              </select>
            </div>
            <div><Label>{t("sop.version")}</Label><Input value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} /></div>
            <div className="col-span-2"><Label>File URL</Label><Input value={form.fileUrl ?? ""} onChange={(e) => setForm({ ...form, fileUrl: e.target.value })} /></div>
            <div><Label>Owner</Label><Input value={form.ownerName ?? ""} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} /></div>
            <div>
              <Label>{t("video.field.dept")}</Label>
              <select className="w-full h-9 border rounded px-2 bg-background" value={form.departmentId ?? ""} onChange={(e) => setForm({ ...form, departmentId: e.target.value ? Number(e.target.value) : null })}>
                <option value="">—</option>{lookups?.departments?.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("action.cancel")}</Button>
            <Button onClick={() => create.mutate(form)} data-testid="btn-save-kn">{t("action.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{ar ? "تعديل المرجع" : "Edit asset"}</DialogTitle></DialogHeader>
          {editing && (
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Title (EN)</Label><Input value={editing.titleEn ?? ""} onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })} data-testid="input-edit-kn-en" /></div>
              <div><Label>Title (AR)</Label><Input value={editing.titleAr ?? ""} onChange={(e) => setEditing({ ...editing, titleAr: e.target.value })} dir="rtl" /></div>
              <div>
                <Label>{t("kn.assetType")}</Label>
                <select className="w-full h-9 border rounded px-2 bg-background" value={editing.assetType} onChange={(e) => setEditing({ ...editing, assetType: e.target.value })}>
                  {TYPES.map((tk) => <option key={tk}>{tk}</option>)}
                </select>
              </div>
              <div><Label>{t("sop.version")}</Label><Input value={editing.version ?? ""} onChange={(e) => setEditing({ ...editing, version: e.target.value })} /></div>
              <div className="col-span-2"><Label>File URL</Label><Input value={editing.fileUrl ?? ""} onChange={(e) => setEditing({ ...editing, fileUrl: e.target.value })} /></div>
              <div><Label>Owner</Label><Input value={editing.ownerName ?? ""} onChange={(e) => setEditing({ ...editing, ownerName: e.target.value })} /></div>
              <div>
                <Label>{t("video.field.dept")}</Label>
                <select className="w-full h-9 border rounded px-2 bg-background" value={editing.departmentId ?? ""} onChange={(e) => setEditing({ ...editing, departmentId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">—</option>{lookups?.departments?.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <Label>{t("video.col.status")}</Label>
                <select className="w-full h-9 border rounded px-2 bg-background" value={editing.status ?? "Draft"} onChange={(e) => setEditing({ ...editing, status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <EditReasonField
                  value={editReason} onChange={setEditReason}
                  required={editing.status === "Published"}
                  statusLabel={ar ? "منشور" : "published"}
                />
              </div>
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>{t("action.cancel")}</Button>
            <Button onClick={submitEdit} disabled={update.isPending} data-testid="btn-update-kn">{t("action.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <VersionHistoryDialog
        open={historyId != null}
        onClose={() => setHistoryId(null)}
        module="knowledgeAssets"
        entityId={historyId}
      />
    </div>
  );
}
