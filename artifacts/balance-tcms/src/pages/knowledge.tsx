import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const TYPES = ["Video", "PDF", "PowerPoint", "ExternalLink", "SOP", "Policy", "WorkInstruction", "QualityForm", "DeviceManual", "ExamTemplate", "CompetencyTemplate", "General"];

export default function KnowledgePage() {
  const t = useT();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<any>({ assetType: "PDF", version: "1.0" });

  const { data: assets = [] } = useQuery<any[]>({ queryKey: ["knowledge"], queryFn: () => apiGet("/api/knowledge-assets") });
  const { data: lookups } = useQuery<any>({ queryKey: ["lookups"], queryFn: () => apiGet("/api/lookups/all") });
  const create = useMutation({ mutationFn: (b: any) => apiPost("/api/knowledge-assets", b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["knowledge"] }); setOpen(false); toast({ title: "Asset added" }); } });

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
              <tr><th className="p-3 text-start">{t("video.col.title")}</th><th className="p-3 text-start">{t("kn.assetType")}</th><th className="p-3 text-start">{t("sop.version")}</th><th className="p-3 text-start">{t("video.col.status")}</th><th></th></tr>
            </thead>
            <tbody>
              {assets.map((a) => (
                <tr key={a.id} className="border-t">
                  <td className="p-3">{a.titleEn}<div className="text-xs text-muted-foreground">{a.titleAr}</div></td>
                  <td className="p-3"><Badge variant="outline">{a.assetType}</Badge></td>
                  <td className="p-3">{a.version}</td>
                  <td className="p-3"><Badge>{a.status}</Badge></td>
                  <td className="p-3">{a.fileUrl && <a href={a.fileUrl} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="w-4 h-4" /></Button></a>}</td>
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
    </div>
  );
}
