import React, { useState } from "react";
import {
  useListCompetencies,
  useCreateCompetency,
  useListEmployees,
  useListTrainingPlans,
  getListCompetenciesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { apiPatch } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ShieldCheck, Plus, Trash2, Pencil } from "lucide-react";
import { VersionHistoryDialog, HistoryButton } from "@/components/VersionHistoryDialog";
import { EditReasonField } from "@/components/EditReasonField";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useT, useLanguage } from "@/lib/i18n";
import { useStatusLabel } from "@/lib/translations";
import { pickName, useDisplayName } from "@/lib/display";

type Crit = { name: string; result: string; notes?: string | null };

export default function Competencies() {
  const t = useT();
  const pick = useDisplayName();
  const statusLabel = useStatusLabel();
  const { language } = useLanguage();
  const { data: competencies, isLoading } = useListCompetencies();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [historyId, setHistoryId] = useState<number | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.competencies" actionKey="action.create" onAction={() => setOpen(true)} />

      {!isLoading && (!competencies || competencies.length === 0) ? (
        <EmptyState
          icon={ShieldCheck}
          titleKey="comp.empty.title"
          descriptionKey="comp.empty.desc"
          actionKey="action.create"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("comp.col.employee")}</TableHead>
                <TableHead>{t("comp.col.plan")}</TableHead>
                <TableHead>{t("comp.col.assessor")}</TableHead>
                <TableHead>{t("comp.col.date")}</TableHead>
                <TableHead>{t("comp.col.result")}</TableHead>
                <TableHead className="w-[110px] text-end">{t("label.actions") || "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {competencies?.map((comp: any) => (
                <TableRow key={comp.id}>
                  <TableCell className="font-medium">{pick(comp.employeeName, comp.employeeNameAr)}</TableCell>
                  <TableCell>{pick(comp.planName, comp.planNameAr)}</TableCell>
                  <TableCell>{comp.assessorName}</TableCell>
                  <TableCell>{new Date(comp.assessmentDate).toLocaleDateString(language === "ar" ? "ar-SA" : "en-GB")}</TableCell>
                  <TableCell>
                    <Badge variant={comp.overallResult === "Pass" || comp.overallResult === "Competent" ? "default" : "destructive"}>{statusLabel(comp.overallResult)}</Badge>
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="inline-flex items-center gap-1">
                      <button type="button" onClick={() => setEditing(comp)} className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted" data-testid={`btn-edit-comp-${comp.id}`}>
                        <Pencil className="w-4 h-4" />
                      </button>
                      <HistoryButton module="competencies" entityId={comp.id} onOpen={setHistoryId} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {open && <CompetencyDialog onClose={() => setOpen(false)} />}
      {editing && <CompetencyEditDialog comp={editing} onClose={() => setEditing(null)} />}
      <VersionHistoryDialog
        open={historyId != null}
        onClose={() => setHistoryId(null)}
        module="competencies"
        entityId={historyId}
      />
    </div>
  );
}

function CompetencyEditDialog({ comp, onClose }: { comp: any; onClose: () => void }) {
  const t = useT();
  const { language } = useLanguage();
  const ar = language === "ar";
  const qc = useQueryClient();
  const [assessorName, setAssessorName] = useState(comp.assessorName ?? "");
  const [assessmentDate, setAssessmentDate] = useState(String(comp.assessmentDate).slice(0, 10));
  const [nextAssessmentDate, setNextAssessmentDate] = useState(comp.nextAssessmentDate ? String(comp.nextAssessmentDate).slice(0, 10) : "");
  const [overallResult, setOverallResult] = useState(comp.overallResult ?? "Pass");
  const [notes, setNotes] = useState(comp.notes ?? "");
  const [actionPlan, setActionPlan] = useState(comp.actionPlan ?? "");
  const [criteria, setCriteria] = useState<Crit[]>(() =>
    Array.isArray(comp.criteria) && comp.criteria.length
      ? comp.criteria.map((c: any) => ({ name: c.name ?? "", result: c.result ?? "Met", notes: c.notes ?? "" }))
      : [{ name: "", result: "Met", notes: "" }],
  );
  const [editReason, setEditReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Approved/finalized assessments are protected — always require reason on edit.
  const requireReason = true;

  const mut = useMutation({
    mutationFn: (b: any) => apiPatch(`/api/competencies/${comp.id}`, b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: getListCompetenciesQueryKey() }); onClose(); },
    onError: (e: any) => setError(e?.message || (ar ? "تعذر التحديث" : "Update failed")),
  });

  const submit = () => {
    setError(null);
    if (editReason.trim().length < 5) {
      setError(ar ? "يلزم سبب التعديل (5 أحرف على الأقل)" : "Edit reason (5+ chars) is required");
      return;
    }
    const cleanC = criteria.filter((c) => c.name.trim());
    if (!cleanC.length) { setError(t("comp.errAtLeastOne")); return; }
    mut.mutate({
      assessorName, assessmentDate,
      nextAssessmentDate: nextAssessmentDate || null,
      overallResult, notes: notes || null, actionPlan: actionPlan || null,
      criteria: cleanC.map((c) => ({ name: c.name, result: c.result, notes: c.notes || null })),
      editReason: editReason.trim(),
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{ar ? "تعديل تقييم الكفاءة" : "Edit competency"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>{t("comp.field.assessorName")} *</Label>
            <Input value={assessorName} onChange={(e) => setAssessorName(e.target.value)} />
          </div>
          <div>
            <Label>{t("comp.field.assessmentDate")}</Label>
            <Input type="date" value={assessmentDate} onChange={(e) => setAssessmentDate(e.target.value)} />
          </div>
          <div>
            <Label>{t("comp.field.nextAssessment")}</Label>
            <Input type="date" value={nextAssessmentDate} onChange={(e) => setNextAssessmentDate(e.target.value)} />
          </div>
          <div>
            <Label>{t("comp.field.overall")}</Label>
            <Select value={overallResult} onValueChange={setOverallResult}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Pass">{t("result.pass")}</SelectItem>
                <SelectItem value="Fail">{t("result.fail")}</SelectItem>
                <SelectItem value="Conditional">{t("result.conditional")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>{t("comp.field.notes")}</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
          <div className="sm:col-span-2">
            <Label>{t("comp.field.actionPlan")}</Label>
            <Textarea value={actionPlan} onChange={(e) => setActionPlan(e.target.value)} rows={2} />
          </div>
        </div>

        <div className="space-y-2 mt-4">
          <div className="flex items-center justify-between">
            <Label className="text-base">{t("comp.criteria")}</Label>
            <Button size="sm" variant="outline" onClick={() => setCriteria([...criteria, { name: "", result: "Met", notes: "" }])}>
              <Plus className="w-4 h-4 me-1" /> {t("action.add")}
            </Button>
          </div>
          {criteria.map((c, i) => (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_140px_1fr_auto] gap-2 items-center">
              <Input placeholder={t("comp.criteriaName")} value={c.name} onChange={(e) => setCriteria(criteria.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
              <Select value={c.result} onValueChange={(v) => setCriteria(criteria.map((x, j) => j === i ? { ...x, result: v } : x))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Met">{t("result.met")}</SelectItem>
                  <SelectItem value="Not Met">{t("result.notMet")}</SelectItem>
                  <SelectItem value="Partial">{t("result.partial")}</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder={t("comp.notesOpt")} value={c.notes ?? ""} onChange={(e) => setCriteria(criteria.map((x, j) => j === i ? { ...x, notes: e.target.value } : x))} />
              {criteria.length > 1 && (
                <Button size="icon" variant="ghost" onClick={() => setCriteria(criteria.filter((_, j) => j !== i))}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <EditReasonField
            value={editReason} onChange={setEditReason} required={requireReason}
            statusLabel={ar ? "معتمد" : "approved"}
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("action.cancel")}</Button>
          <Button onClick={submit} disabled={mut.isPending || !assessorName} data-testid="button-update-competency">{t("action.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CompetencyDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { language } = useLanguage();
  const qc = useQueryClient();
  const { data: employees } = useListEmployees();
  const { data: plans } = useListTrainingPlans();
  const [employeeId, setEmployeeId] = useState("");
  const [planId, setPlanId] = useState("");
  const [assessorName, setAssessorName] = useState("");
  const [method, setMethod] = useState("Direct Observation");
  const [assessmentDate, setAssessmentDate] = useState(new Date().toISOString().slice(0, 10));
  const [nextAssessmentDate, setNextAssessmentDate] = useState("");
  const [overallResult, setOverallResult] = useState("Pass");
  const [notes, setNotes] = useState("");
  const [actionPlan, setActionPlan] = useState("");
  const [criteria, setCriteria] = useState<Crit[]>([{ name: "", result: "Met", notes: "" }]);
  const [error, setError] = useState<string | null>(null);

  const mut = useCreateCompetency({
    mutation: {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getListCompetenciesQueryKey() }); onClose(); },
      onError: (e: any) => setError(e?.message || t("error.generic")),
    },
  });

  const submit = () => {
    setError(null);
    const cleanC = criteria.filter((c) => c.name.trim());
    if (!cleanC.length) { setError(t("comp.errAtLeastOne")); return; }
    mut.mutate({
      data: {
        employeeId: Number(employeeId), planId: Number(planId),
        assessorName, method, assessmentDate,
        nextAssessmentDate: nextAssessmentDate || null,
        overallResult, notes: notes || null, actionPlan: actionPlan || null,
        criteria: cleanC.map((c) => ({ name: c.name, result: c.result, notes: c.notes || null })),
      },
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t("comp.new")}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>{t("comp.col.employee")} *</Label>
            <Select value={employeeId} onValueChange={setEmployeeId}>
              <SelectTrigger><SelectValue placeholder={t("action.select")} /></SelectTrigger>
              <SelectContent>
                {employees?.map((e: any) => <SelectItem key={e.id} value={String(e.id)}>{pickName(e.fullName, e.fullNameAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("comp.col.plan")} *</Label>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger><SelectValue placeholder={t("action.select")} /></SelectTrigger>
              <SelectContent>
                {plans?.map((p: any) => <SelectItem key={p.id} value={String(p.id)}>{pickName(p.name, p.nameAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("comp.field.assessorName")} *</Label>
            <Input value={assessorName} onChange={(e) => setAssessorName(e.target.value)} />
          </div>
          <div>
            <Label>{t("comp.field.method")}</Label>
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Direct Observation">{t("method.directObservation")}</SelectItem>
                <SelectItem value="Written Test">{t("method.writtenTest")}</SelectItem>
                <SelectItem value="Practical Demonstration">{t("method.practicalDemonstration")}</SelectItem>
                <SelectItem value="Case Study">{t("method.caseStudy")}</SelectItem>
                <SelectItem value="Blind Sample">{t("method.blindSample")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("comp.field.assessmentDate")}</Label>
            <Input type="date" value={assessmentDate} onChange={(e) => setAssessmentDate(e.target.value)} />
          </div>
          <div>
            <Label>{t("comp.field.nextAssessment")}</Label>
            <Input type="date" value={nextAssessmentDate} onChange={(e) => setNextAssessmentDate(e.target.value)} />
          </div>
          <div>
            <Label>{t("comp.field.overall")}</Label>
            <Select value={overallResult} onValueChange={setOverallResult}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Pass">{t("result.pass")}</SelectItem>
                <SelectItem value="Fail">{t("result.fail")}</SelectItem>
                <SelectItem value="Conditional">{t("result.conditional")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>{t("comp.field.notes")}</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
          <div className="sm:col-span-2">
            <Label>{t("comp.field.actionPlan")}</Label>
            <Textarea value={actionPlan} onChange={(e) => setActionPlan(e.target.value)} rows={2} />
          </div>
        </div>

        <div className="space-y-2 mt-4">
          <div className="flex items-center justify-between">
            <Label className="text-base">{t("comp.criteria")}</Label>
            <Button size="sm" variant="outline" onClick={() => setCriteria([...criteria, { name: "", result: "Met", notes: "" }])}>
              <Plus className="w-4 h-4 me-1" /> {t("action.add")}
            </Button>
          </div>
          {criteria.map((c, i) => (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_140px_1fr_auto] gap-2 items-center">
              <Input placeholder={t("comp.criteriaName")} value={c.name} onChange={(e) => setCriteria(criteria.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
              <Select value={c.result} onValueChange={(v) => setCriteria(criteria.map((x, j) => j === i ? { ...x, result: v } : x))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Met">{t("result.met")}</SelectItem>
                  <SelectItem value="Not Met">{t("result.notMet")}</SelectItem>
                  <SelectItem value="Partial">{t("result.partial")}</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder={t("comp.notesOpt")} value={c.notes ?? ""} onChange={(e) => setCriteria(criteria.map((x, j) => j === i ? { ...x, notes: e.target.value } : x))} />
              {criteria.length > 1 && (
                <Button size="icon" variant="ghost" onClick={() => setCriteria(criteria.filter((_, j) => j !== i))}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          ))}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("action.cancel")}</Button>
          <Button onClick={submit} disabled={mut.isPending || !employeeId || !planId || !assessorName} data-testid="button-save-competency">{t("action.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
