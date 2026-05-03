import React, { useState } from "react";
import {
  useListCompetencies,
  useCreateCompetency,
  useListEmployees,
  useListTrainingPlans,
  getListCompetenciesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ShieldCheck, Plus, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Crit = { name: string; result: string; notes?: string | null };

export default function Competencies() {
  const { data: competencies, isLoading } = useListCompetencies();
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.competencies" actionKey="action.create" onAction={() => setOpen(true)} />

      {!isLoading && (!competencies || competencies.length === 0) ? (
        <EmptyState
          icon={ShieldCheck}
          titleKey="No competencies found"
          descriptionKey="Record your first competency assessment."
          actionKey="action.create"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Assessor</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {competencies?.map((comp) => (
                <TableRow key={comp.id}>
                  <TableCell className="font-medium">{comp.employeeName}</TableCell>
                  <TableCell>{comp.planName}</TableCell>
                  <TableCell>{comp.assessorName}</TableCell>
                  <TableCell>{new Date(comp.assessmentDate).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Badge variant={comp.overallResult === "Pass" ? "default" : "destructive"}>{comp.overallResult}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {open && <CompetencyDialog onClose={() => setOpen(false)} />}
    </div>
  );
}

function CompetencyDialog({ onClose }: { onClose: () => void }) {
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
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListCompetenciesQueryKey() });
        onClose();
      },
      onError: (e: any) => setError(e?.message || "Failed"),
    },
  });

  const submit = () => {
    setError(null);
    const cleanC = criteria.filter((c) => c.name.trim());
    if (!cleanC.length) { setError("Add at least one criterion"); return; }
    mut.mutate({
      data: {
        employeeId: Number(employeeId),
        planId: Number(planId),
        assessorName,
        method,
        assessmentDate,
        nextAssessmentDate: nextAssessmentDate || null,
        overallResult,
        notes: notes || null,
        actionPlan: actionPlan || null,
        criteria: cleanC.map((c) => ({ name: c.name, result: c.result, notes: c.notes || null })),
      },
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>New Competency Assessment</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Employee *</Label>
            <Select value={employeeId} onValueChange={setEmployeeId}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                {employees?.map((e: any) => <SelectItem key={e.id} value={String(e.id)}>{e.fullName}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Plan *</Label>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                {plans?.map((p: any) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Assessor Name *</Label>
            <Input value={assessorName} onChange={(e) => setAssessorName(e.target.value)} />
          </div>
          <div>
            <Label>Method</Label>
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Direct Observation">Direct Observation</SelectItem>
                <SelectItem value="Written Test">Written Test</SelectItem>
                <SelectItem value="Practical Demonstration">Practical Demonstration</SelectItem>
                <SelectItem value="Case Study">Case Study</SelectItem>
                <SelectItem value="Blind Sample">Blind Sample</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Assessment Date</Label>
            <Input type="date" value={assessmentDate} onChange={(e) => setAssessmentDate(e.target.value)} />
          </div>
          <div>
            <Label>Next Assessment</Label>
            <Input type="date" value={nextAssessmentDate} onChange={(e) => setNextAssessmentDate(e.target.value)} />
          </div>
          <div>
            <Label>Overall Result</Label>
            <Select value={overallResult} onValueChange={setOverallResult}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Pass">Pass</SelectItem>
                <SelectItem value="Fail">Fail</SelectItem>
                <SelectItem value="Conditional">Conditional</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
          <div className="sm:col-span-2">
            <Label>Action Plan</Label>
            <Textarea value={actionPlan} onChange={(e) => setActionPlan(e.target.value)} rows={2} />
          </div>
        </div>

        <div className="space-y-2 mt-4">
          <div className="flex items-center justify-between">
            <Label className="text-base">Criteria</Label>
            <Button size="sm" variant="outline" onClick={() => setCriteria([...criteria, { name: "", result: "Met", notes: "" }])}>
              <Plus className="w-4 h-4 me-1" /> Add
            </Button>
          </div>
          {criteria.map((c, i) => (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_140px_1fr_auto] gap-2 items-center">
              <Input placeholder="Criterion name" value={c.name} onChange={(e) => setCriteria(criteria.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
              <Select value={c.result} onValueChange={(v) => setCriteria(criteria.map((x, j) => j === i ? { ...x, result: v } : x))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Met">Met</SelectItem>
                  <SelectItem value="Not Met">Not Met</SelectItem>
                  <SelectItem value="Partial">Partial</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder="Notes (optional)" value={c.notes ?? ""} onChange={(e) => setCriteria(criteria.map((x, j) => j === i ? { ...x, notes: e.target.value } : x))} />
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
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={mut.isPending || !employeeId || !planId || !assessorName} data-testid="button-save-competency">Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
