import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ExternalLink, FileSignature } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function MySopsPage() {
  const t = useT();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [signDialog, setSignDialog] = useState<any>(null);
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState(false);

  const { data: items = [] } = useQuery<any[]>({ queryKey: ["my-sops"], queryFn: () => apiGet("/api/sop-acknowledgments/me") });

  const sign = useMutation({
    mutationFn: (id: number) => apiPost(`/api/sop-acknowledgments/${id}/sign`, { signatureName: name }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-sops"] });
      setSignDialog(null); setName(""); setConfirm(false);
      toast({ title: t("sop.signed") });
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t("nav.mySops")}</h1>
      {items.length === 0 ? (
        <Card><CardContent className="p-12 text-center text-muted-foreground">{t("sop.mySopsEmpty")}</CardContent></Card>
      ) : (
        <div className="grid gap-4">
          {items.map((it: any) => (
            <Card key={it.ack.id} data-testid={`mysop-${it.ack.id}`}>
              <CardContent className="p-4 flex items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{it.sop.titleEn}</h3>
                    <Badge variant="outline">{t("sop.version")} {it.ack.versionAcknowledged}</Badge>
                    {it.ack.status === "Signed" ? <Badge className="bg-green-600">{t("sop.signed")}</Badge> : <Badge variant="secondary">{t("sop.pending")}</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground" dir="rtl">{it.sop.titleAr}</p>
                  <p className="text-xs text-muted-foreground mt-1">{it.sop.documentNumber} • {t("sop.effective")}: {it.sop.effectiveDate ?? "—"}</p>
                  {it.ack.signedAt && <p className="text-xs text-green-700 mt-1">{t("sop.signedAt")}: {new Date(it.ack.signedAt).toLocaleString()}</p>}
                </div>
                <div className="flex gap-2">
                  {it.sop.fileUrl && <a href={it.sop.fileUrl} target="_blank" rel="noreferrer"><Button variant="outline"><ExternalLink className="w-4 h-4 me-1" />Open</Button></a>}
                  {it.ack.status === "Pending" && (
                    <Button onClick={() => { setSignDialog(it); setName(""); setConfirm(false); }} data-testid={`btn-sign-${it.ack.id}`}>
                      <FileSignature className="w-4 h-4 me-1" />{t("sop.signNow")}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!signDialog} onOpenChange={(o) => !o && setSignDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("sop.signNow")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <p className="text-sm">{signDialog?.sop?.titleEn} — v{signDialog?.ack?.versionAcknowledged}</p>
            <label className="flex items-start gap-2"><Checkbox checked={confirm} onCheckedChange={(v) => setConfirm(!!v)} data-testid="check-confirm" />
              <span className="text-sm">{t("sop.signConfirm")}</span>
            </label>
            <div><label className="text-sm">Signature (your full name)</label><Input value={name} onChange={(e) => setName(e.target.value)} data-testid="input-signature" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSignDialog(null)}>{t("action.cancel")}</Button>
            <Button onClick={() => sign.mutate(signDialog.ack.id)} disabled={!confirm || !name || sign.isPending} data-testid="btn-confirm-sign">{t("sop.signNow")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
