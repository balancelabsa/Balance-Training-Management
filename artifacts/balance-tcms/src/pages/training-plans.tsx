import React, { useEffect, useState } from "react";
import {
  useListTrainingPlans,
  useCreateTrainingPlan,
  useUpdateTrainingPlan,
  useDeleteTrainingPlan,
  useListDepartments,
  getListTrainingPlansQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { BookOpen, Pencil, Trash2 } from "lucide-react";
import { VersionHistoryDialog, HistoryButton } from "@/components/VersionHistoryDialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useT, useLanguage } from "@/lib/i18n";
import { useStatusLabel, useTrainingTypeLabel } from "@/lib/translations";
import { pickName, useDisplayName } from "@/lib/display";
import { useToast } from "@/hooks/use-toast";

type Plan = any;

export default function TrainingPlans() {
  const t = useT();
  const pick = useDisplayName();
  const statusLabel = useStatusLabel();
  const typeLabel = useTrainingTypeLabel();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: plans, isLoading } = useListTrainingPlans();
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const [historyId, setHistoryId] = useState<number | null>(null);
  const del = useDeleteTrainingPlan();

  const handleDelete = async (plan: Plan) => {
    if (!confirm(t("confirm.delete"))) return;
    try {
      await del.mutateAsync({ id: plan.id });
      await qc.invalidateQueries({ queryKey: getListTrainingPlansQueryKey() });
      toast({ title: t("toast.deleted") });
    } catch (e: any) {
      toast({ title: t("toast.error"), description: e?.message || t("error.generic"), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.trainingPlans" actionKey="action.create" onAction={() => setEditing("new")} />

      {!isLoading && (!plans || plans.length === 0) ? (
        <EmptyState
          icon={BookOpen}
          titleKey="plan.empty.title"
          descriptionKey="plan.empty.desc"
          actionKey="action.create"
          onAction={() => setEditing("new")}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("plan.col.plan")}</TableHead>
                <TableHead>{t("label.type")}</TableHead>
                <TableHead>{t("label.department")}</TableHead>
                <TableHead>{t("label.validity")}</TableHead>
                <TableHead>{t("label.status")}</TableHead>
                <TableHead className="w-[120px] text-end">{t("master.col.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plans?.map((plan: Plan) => (
                <TableRow key={plan.id} data-testid={`row-plan-${plan.id}`}>
                  <TableCell>
                    <div className="font-medium">{pick(plan.name, plan.nameAr)}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={plan.isMandatory ? "default" : "secondary"}>{typeLabel(plan.trainingType)}</Badge>
                  </TableCell>
                  <TableCell>{pick(plan.departmentName, plan.departmentNameAr) || "—"}</TableCell>
                  <TableCell>{plan.validityMonths ? `${plan.validityMonths} ${t("label.months")}` : "—"}</TableCell>
                  <TableCell>
                    <Badge variant={plan.status === "Active" ? "default" : "outline"}>{statusLabel(plan.status)}</Badge>
                  </TableCell>
                  <TableCell className="text-end space-x-1 rtl:space-x-reverse">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEditing(plan)}
                      aria-label={t("action.edit")}
                      data-testid={`button-edit-plan-${plan.id}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => void handleDelete(plan)}
                      aria-label={t("action.delete")}
                      data-testid={`button-delete-plan-${plan.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                    <HistoryButton module="trainingPlans" entityId={plan.id} onOpen={(id) => setHistoryId(id)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {editing && (
        <PlanDialog
          plan={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      <VersionHistoryDialog
        open={historyId != null}
        onClose={() => setHistoryId(null)}
        module="trainingPlans"
        entityId={historyId}
      />
    </div>
  );
}

function PlanDialog({ plan, onClose }: { plan: Plan | null; onClose: () => void }) {
  const t = useT();
  const { language } = useLanguage();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: departments } = useListDepartments();
  const isEdit = plan !== null;

  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [trainingType, setTrainingType] = useState("Initial");
  const [departmentId, setDepartmentId] = useState("none");
  const [isMandatory, setIsMandatory] = useState(true);
  const [validityMonths, setValidityMonths] = useState<number | "">(12);
  const [requiresExam, setRequiresExam] = useState(true);
  const [requiresCompetency, setRequiresCompetency] = useState(false);
  const [issuesCertificate, setIssuesCertificate] = useState(true);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10));
  const [status, setStatus] = useState("Active");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!plan) return;
    setName(plan.name ?? "");
    setNameAr(plan.nameAr ?? "");
    setTrainingType(plan.trainingType ?? "Initial");
    setDepartmentId(plan.departmentId == null ? "none" : String(plan.departmentId));
    setIsMandatory(!!plan.isMandatory);
    setValidityMonths(plan.validityMonths ?? "");
    setRequiresExam(!!plan.requiresExam);
    setRequiresCompetency(!!plan.requiresCompetency);
    setIssuesCertificate(!!plan.issuesCertificate);
    setStartDate((plan.startDate ?? "").slice(0, 10) || new Date().toISOString().slice(0, 10));
    setEndDate((plan.endDate ?? "").slice(0, 10) || new Date().toISOString().slice(0, 10));
    setStatus(plan.status ?? "Active");
    setDescription(plan.description ?? "");
  }, [plan]);

  const create = useCreateTrainingPlan();
  const update = useUpdateTrainingPlan();
  const pending = create.isPending || update.isPending;

  const submit = async () => {
    setError(null);
    const body = {
      name,
      nameAr,
      trainingType,
      departmentId: departmentId === "none" ? null : Number(departmentId),
      isMandatory,
      validityMonths: validityMonths === "" ? null : Number(validityMonths),
      requiresExam,
      requiresCompetency,
      issuesCertificate,
      startDate,
      endDate,
      status,
      description: description || null,
    };
    try {
      if (isEdit && plan) {
        await update.mutateAsync({ id: plan.id, data: body });
        toast({ title: t("toast.saved") });
      } else {
        await create.mutateAsync({ data: body });
        toast({ title: t("toast.created") });
      }
      await qc.invalidateQueries({ queryKey: getListTrainingPlansQueryKey() });
      onClose();
    } catch (e: any) {
      setError(e?.message || t("error.generic"));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t(isEdit ? "plan.edit" : "plan.add")}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>{t("label.nameEn")} *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} data-testid="input-plan-name-en" />
          </div>
          <div>
            <Label>{t("label.nameAr")} *</Label>
            <Input value={nameAr} onChange={(e) => setNameAr(e.target.value)} dir="rtl" data-testid="input-plan-name-ar" />
          </div>
          <div>
            <Label>{t("label.type")}</Label>
            <Select value={trainingType} onValueChange={setTrainingType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Initial">{t("trainingType.initial")}</SelectItem>
                <SelectItem value="Refresher">{t("trainingType.refresher")}</SelectItem>
                <SelectItem value="Corrective">{t("trainingType.corrective")}</SelectItem>
                <SelectItem value="Onboarding">{t("trainingType.onboarding")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("label.department")}</Label>
            <Select value={departmentId} onValueChange={setDepartmentId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {departments?.map((d: any) => <SelectItem key={d.id} value={String(d.id)}>{pickName(d.name, d.nameAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("label.validityMonths")}</Label>
            <Input type="number" value={validityMonths} onChange={(e) => setValidityMonths(e.target.value === "" ? "" : Number(e.target.value))} />
          </div>
          <div>
            <Label>{t("label.status")}</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Active">{t("status.active")}</SelectItem>
                <SelectItem value="Draft">{t("status.draft")}</SelectItem>
                <SelectItem value="Archived">{t("status.archived")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("label.startDate")}</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <Label>{t("label.endDate")}</Label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={isMandatory} onCheckedChange={(v) => setIsMandatory(!!v)} /> {t("label.mandatory")}</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={requiresExam} onCheckedChange={(v) => setRequiresExam(!!v)} /> {t("label.requiresExam")}</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={requiresCompetency} onCheckedChange={(v) => setRequiresCompetency(!!v)} /> {t("label.requiresCompetency")}</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={issuesCertificate} onCheckedChange={(v) => setIssuesCertificate(!!v)} /> {t("label.issuesCertificate")}</label>
          </div>
          <div className="sm:col-span-2">
            <Label>{t("label.description")}</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>{t("action.cancel")}</Button>
          <Button onClick={() => void submit()} disabled={pending || !name || !nameAr} data-testid="button-save-plan">{t("action.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
