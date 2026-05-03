import React, { useState } from "react";
import {
  useListTrainingPlans,
  useCreateTrainingPlan,
  useListDepartments,
  getListTrainingPlansQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { BookOpen } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useT } from "@/lib/i18n";

export default function TrainingPlans() {
  const t = useT();
  const { data: plans, isLoading } = useListTrainingPlans();
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.trainingPlans" actionKey="action.create" onAction={() => setOpen(true)} />

      {!isLoading && (!plans || plans.length === 0) ? (
        <EmptyState
          icon={BookOpen}
          titleKey="No plans found"
          descriptionKey="Create your first training plan."
          actionKey="action.create"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Validity</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plans?.map((plan) => (
                <TableRow key={plan.id}>
                  <TableCell>
                    <div className="font-medium">{plan.name}</div>
                    <div className="text-sm text-muted-foreground" dir="rtl">{plan.nameAr}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={plan.isMandatory ? "default" : "secondary"}>{plan.trainingType}</Badge>
                  </TableCell>
                  <TableCell>{plan.departmentName ?? "-"}</TableCell>
                  <TableCell>{plan.validityMonths ? `${plan.validityMonths} months` : "—"}</TableCell>
                  <TableCell>
                    <Badge variant={plan.status === "Active" ? "default" : "outline"}>{plan.status}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {open && <PlanDialog onClose={() => setOpen(false)} />}
    </div>
  );
}

function PlanDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const qc = useQueryClient();
  const { data: departments } = useListDepartments();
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

  const mut = useCreateTrainingPlan({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListTrainingPlansQueryKey() });
        onClose();
      },
      onError: (e: any) => setError(e?.message || "Failed to create plan"),
    },
  });

  const submit = () => {
    setError(null);
    mut.mutate({
      data: {
        name, nameAr, trainingType,
        departmentId: departmentId === "none" ? null : Number(departmentId),
        isMandatory,
        validityMonths: validityMonths === "" ? null : Number(validityMonths),
        requiresExam, requiresCompetency, issuesCertificate,
        startDate, endDate, status,
        description: description || null,
      },
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t("plan.add") || "New Training Plan"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Name (EN) *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} data-testid="input-plan-name-en" />
          </div>
          <div>
            <Label>Name (AR) *</Label>
            <Input value={nameAr} onChange={(e) => setNameAr(e.target.value)} dir="rtl" data-testid="input-plan-name-ar" />
          </div>
          <div>
            <Label>Type</Label>
            <Select value={trainingType} onValueChange={setTrainingType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Initial">Initial</SelectItem>
                <SelectItem value="Refresher">Refresher</SelectItem>
                <SelectItem value="Corrective">Corrective</SelectItem>
                <SelectItem value="Onboarding">Onboarding</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Department</Label>
            <Select value={departmentId} onValueChange={setDepartmentId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {departments?.map((d: any) => <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Validity (months)</Label>
            <Input type="number" value={validityMonths} onChange={(e) => setValidityMonths(e.target.value === "" ? "" : Number(e.target.value))} />
          </div>
          <div>
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Draft">Draft</SelectItem>
                <SelectItem value="Archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Start Date</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <Label>End Date</Label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={isMandatory} onCheckedChange={(v) => setIsMandatory(!!v)} /> Mandatory</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={requiresExam} onCheckedChange={(v) => setRequiresExam(!!v)} /> Requires Exam</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={requiresCompetency} onCheckedChange={(v) => setRequiresCompetency(!!v)} /> Requires Competency</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={issuesCertificate} onCheckedChange={(v) => setIssuesCertificate(!!v)} /> Issues Certificate</label>
          </div>
          <div className="sm:col-span-2">
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={mut.isPending || !name || !nameAr} data-testid="button-save-plan">Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
