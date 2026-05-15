import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { useT, useLanguage } from "@/lib/i18n";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { History } from "lucide-react";

type Row = {
  id: number;
  userName: string | null;
  action: string;
  createdAt: string;
  oldData: string | null;
  newData: string | null;
  ipAddress: string | null;
};

function safeParse(s: string | null): any {
  if (!s) return null;
  try { return JSON.parse(s); } catch { return s; }
}

function diffFields(oldD: any, newD: any): { key: string; from: any; to: any }[] {
  const out: { key: string; from: any; to: any }[] = [];
  const fromObj = oldD && typeof oldD === "object" ? oldD : {};
  const toObj = newD && typeof newD === "object" ? newD : {};
  const keys = new Set<string>([...Object.keys(fromObj), ...Object.keys(toObj)]);
  keys.delete("_editReason");
  keys.delete("updatedAt");
  for (const k of keys) {
    const a = (fromObj as any)[k];
    const b = (toObj as any)[k];
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ key: k, from: a, to: b });
  }
  return out;
}

function fmtVal(v: any, ar: boolean): string {
  if (v == null) return ar ? "—" : "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export function VersionHistoryDialog({
  open, onClose, module, entityId, title,
}: {
  open: boolean; onClose: () => void;
  module: string; entityId: number | null;
  title?: string;
}) {
  const t = useT();
  const { language } = useLanguage();
  const ar = language === "ar";
  const enabled = open && entityId != null;
  const { data: rows = [], isLoading } = useQuery<Row[]>({
    queryKey: ["audit-entity", module, entityId],
    queryFn: () => apiGet(`/api/audit-logs/entity/${module}/${entityId}`),
    enabled,
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="w-4 h-4" />
            {title || (ar ? "سجل التغييرات" : "Version history")}
          </DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <div className="text-sm text-muted-foreground py-8 text-center">{ar ? "جاري التحميل..." : "Loading..."}</div>
        ) : rows.length === 0 ? (
          <div className="text-sm text-muted-foreground py-8 text-center">{ar ? "لا توجد تغييرات مسجلة." : "No history recorded for this record yet."}</div>
        ) : (
          <ol className="relative border-s ms-3 space-y-4">
            {rows.map((r) => {
              const oldD = safeParse(r.oldData);
              const newD = safeParse(r.newData);
              const reason = newD && typeof newD === "object" ? (newD as any)._editReason : null;
              const diffs = diffFields(oldD, newD);
              return (
                <li key={r.id} className="ms-4">
                  <div className="absolute -start-1.5 mt-1.5 w-3 h-3 rounded-full bg-primary border-2 border-background" />
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="capitalize">{r.action}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {new Date(r.createdAt).toLocaleString(ar ? "ar-SA" : "en-GB")} • {r.userName || (ar ? "النظام" : "system")}
                    </span>
                  </div>
                  {reason && (
                    <p className="text-xs mt-1.5 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 rounded p-2">
                      <span className="font-medium">{ar ? "سبب التعديل: " : "Reason: "}</span>{reason}
                    </p>
                  )}
                  {diffs.length > 0 ? (
                    <ul className="mt-2 text-xs space-y-1">
                      {diffs.slice(0, 12).map((d) => (
                        <li key={d.key} className="grid grid-cols-[140px_1fr] gap-2 items-start">
                          <span className="font-medium text-muted-foreground truncate">{d.key}</span>
                          <span>
                            <span className="line-through text-rose-600 break-all">{fmtVal(d.from, ar)}</span>
                            <span className="mx-1.5 text-muted-foreground">→</span>
                            <span className="text-emerald-700 break-all">{fmtVal(d.to, ar)}</span>
                          </span>
                        </li>
                      ))}
                      {diffs.length > 12 && <li className="text-muted-foreground">+{diffs.length - 12} {ar ? "حقل آخر" : "more fields"}</li>}
                    </ul>
                  ) : oldD == null && newD != null ? (
                    <p className="text-xs mt-1 text-muted-foreground">{ar ? "تم إنشاء السجل" : "Record created"}</p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function HistoryButton({
  module, entityId, onOpen,
}: { module: string; entityId: number; onOpen: (id: number) => void }) {
  const { language } = useLanguage();
  const ar = language === "ar";
  return (
    <button
      type="button"
      title={ar ? "سجل التغييرات" : "Version history"}
      onClick={() => onOpen(entityId)}
      className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted"
      data-testid={`btn-history-${module}-${entityId}`}
    >
      <History className="w-4 h-4" />
    </button>
  );
}
