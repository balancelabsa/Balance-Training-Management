import React, { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pencil, Trash2 } from "lucide-react";
import { useT, useLanguage } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";

export type MasterRow = { id: number; name: string; nameAr: string };

export type MasterDataPageProps = {
  titleKey: string;
  emptyTitleKey: string;
  emptyDescKey: string;
  icon: any;
  rows?: MasterRow[];
  isLoading?: boolean;
  /** mutate({ data: {name, nameAr} }) */
  onCreate: (body: { name: string; nameAr: string }) => Promise<void>;
  /** mutate({ id, data: {name, nameAr} }) */
  onUpdate: (id: number, body: { name: string; nameAr: string }) => Promise<void>;
  /** mutate({ id }) */
  onDelete: (id: number) => Promise<void>;
  /** Used in audit toasts */
  invalidateKey: any;
};

export function MasterDataPage({
  titleKey,
  emptyTitleKey,
  emptyDescKey,
  icon,
  rows,
  isLoading,
  onCreate,
  onUpdate,
  onDelete,
  invalidateKey,
}: MasterDataPageProps) {
  const t = useT();
  const { language } = useLanguage();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<MasterRow | "new" | null>(null);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.nameAr.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const isEmpty = !isLoading && (!rows || rows.length === 0);

  const handleDelete = async (row: MasterRow) => {
    if (!confirm(t("confirm.delete"))) return;
    try {
      await onDelete(row.id);
      await qc.invalidateQueries({ queryKey: invalidateKey });
      toast({ title: t("toast.deleted") });
    } catch (e: any) {
      toast({
        title: t("toast.error"),
        description: e?.message || t("error.generic"),
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        titleKey={titleKey}
        descriptionKey="masterData.subtitle"
        actionKey="action.add"
        onAction={() => setEditing("new")}
      />

      {isEmpty ? (
        <EmptyState
          icon={icon}
          titleKey={emptyTitleKey}
          descriptionKey={emptyDescKey}
          actionKey="action.add"
          onAction={() => setEditing("new")}
        />
      ) : (
        <div className="space-y-3">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("action.search")}
            className="max-w-sm"
            data-testid="input-search"
          />
          <div className="bg-card border rounded-lg overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("master.col.nameAr")}</TableHead>
                  <TableHead>{t("master.col.nameEn")}</TableHead>
                  <TableHead className="w-[120px] text-end">
                    {t("master.col.actions")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.id} data-testid={`row-${r.id}`}>
                    <TableCell className="font-medium" dir="rtl">
                      {r.nameAr}
                    </TableCell>
                    <TableCell dir="ltr">{r.name}</TableCell>
                    <TableCell className="text-end space-x-1 rtl:space-x-reverse">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setEditing(r)}
                        aria-label={t("action.edit")}
                        data-testid={`button-edit-${r.id}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => void handleDelete(r)}
                        aria-label={t("action.delete")}
                        data-testid={`button-delete-${r.id}`}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="text-center text-sm text-muted-foreground py-8"
                    >
                      {t("master.empty.search")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {editing && (
        <EditDialog
          row={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSubmit={async (body) => {
            try {
              if (editing === "new") {
                await onCreate(body);
                toast({ title: t("toast.created") });
              } else {
                await onUpdate(editing.id, body);
                toast({ title: t("toast.saved") });
              }
              await qc.invalidateQueries({ queryKey: invalidateKey });
              setEditing(null);
            } catch (e: any) {
              toast({
                title: t("toast.error"),
                description: e?.message || t("error.generic"),
                variant: "destructive",
              });
            }
          }}
        />
      )}
    </div>
  );
}

function EditDialog({
  row,
  onClose,
  onSubmit,
}: {
  row: MasterRow | null;
  onClose: () => void;
  onSubmit: (body: { name: string; nameAr: string }) => Promise<void>;
}) {
  const t = useT();
  const [name, setName] = useState(row?.name ?? "");
  const [nameAr, setNameAr] = useState(row?.nameAr ?? "");
  const [saving, setSaving] = useState(false);
  const valid = name.trim() && nameAr.trim();
  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {t(row ? "master.dialog.edit" : "master.dialog.add")}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>{t("master.col.nameAr")} *</Label>
            <Input
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              dir="rtl"
              data-testid="input-name-ar"
            />
          </div>
          <div>
            <Label>{t("master.col.nameEn")} *</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              dir="ltr"
              data-testid="input-name-en"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {t("action.cancel")}
          </Button>
          <Button
            disabled={!valid || saving}
            onClick={async () => {
              setSaving(true);
              try {
                await onSubmit({ name: name.trim(), nameAr: nameAr.trim() });
              } finally {
                setSaving(false);
              }
            }}
            data-testid="button-save"
          >
            {t("action.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
