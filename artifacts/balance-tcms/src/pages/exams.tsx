import React, { useState } from "react";
import {
  useListExams,
  useCreateExam,
  useListTrainingPlans,
  getListExamsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { FileText, Plus, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Q = { text: string; options: string[]; correctIndex: number };

export default function Exams() {
  const { data: exams, isLoading } = useListExams();
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.exams" actionKey="action.create" onAction={() => setOpen(true)} />

      {!isLoading && (!exams || exams.length === 0) ? (
        <EmptyState
          icon={FileText}
          titleKey="No exams found"
          descriptionKey="Create your first exam."
          actionKey="action.create"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Duration (min)</TableHead>
                <TableHead>Passing Score</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {exams?.map((exam) => (
                <TableRow key={exam.id}>
                  <TableCell className="font-medium">{exam.title}</TableCell>
                  <TableCell>{exam.planName}</TableCell>
                  <TableCell>{exam.durationMinutes}</TableCell>
                  <TableCell>{exam.passingScore}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {open && <ExamDialog onClose={() => setOpen(false)} />}
    </div>
  );
}

function ExamDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { data: plans } = useListTrainingPlans();
  const [title, setTitle] = useState("");
  const [planId, setPlanId] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [passingScore, setPassingScore] = useState(70);
  const [attemptsAllowed, setAttemptsAllowed] = useState(3);
  const [questions, setQuestions] = useState<Q[]>([
    { text: "", options: ["", "", "", ""], correctIndex: 0 },
  ]);
  const [error, setError] = useState<string | null>(null);

  const mut = useCreateExam({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListExamsQueryKey() });
        onClose();
      },
      onError: (e: any) => setError(e?.message || "Failed"),
    },
  });

  const updateQ = (idx: number, patch: Partial<Q>) => {
    setQuestions((qs) => qs.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };
  const updateOpt = (qi: number, oi: number, v: string) => {
    setQuestions((qs) => qs.map((q, i) => i === qi ? { ...q, options: q.options.map((o, j) => j === oi ? v : o) } : q));
  };

  const submit = () => {
    setError(null);
    const cleanQs = questions.filter((q) => q.text.trim() && q.options.every((o) => o.trim()));
    if (cleanQs.length === 0) { setError("Add at least one complete question"); return; }
    mut.mutate({
      data: {
        title,
        planId: Number(planId),
        durationMinutes: Number(durationMinutes),
        passingScore: Number(passingScore),
        attemptsAllowed: Number(attemptsAllowed),
        questions: cleanQs.map((q) => ({ text: q.text, kind: "MCQ", options: q.options, correctIndex: q.correctIndex })),
      },
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>New Exam</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Label>Title *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} data-testid="input-exam-title" />
          </div>
          <div className="sm:col-span-2">
            <Label>Plan *</Label>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger><SelectValue placeholder="Select plan" /></SelectTrigger>
              <SelectContent>
                {plans?.map((p: any) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Duration (min)</Label>
            <Input type="number" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} />
          </div>
          <div>
            <Label>Passing Score (%)</Label>
            <Input type="number" value={passingScore} onChange={(e) => setPassingScore(Number(e.target.value))} />
          </div>
          <div>
            <Label>Attempts Allowed</Label>
            <Input type="number" value={attemptsAllowed} onChange={(e) => setAttemptsAllowed(Number(e.target.value))} />
          </div>
        </div>

        <div className="space-y-3 mt-4">
          <div className="flex items-center justify-between">
            <Label className="text-base">Questions</Label>
            <Button size="sm" variant="outline" onClick={() => setQuestions([...questions, { text: "", options: ["", "", "", ""], correctIndex: 0 }])}>
              <Plus className="w-4 h-4 me-1" /> Add Question
            </Button>
          </div>
          {questions.map((q, qi) => (
            <div key={qi} className="border rounded-md p-3 space-y-2">
              <div className="flex items-start gap-2">
                <Textarea
                  className="flex-1"
                  rows={2}
                  placeholder={`Question ${qi + 1}`}
                  value={q.text}
                  onChange={(e) => updateQ(qi, { text: e.target.value })}
                />
                {questions.length > 1 && (
                  <Button size="icon" variant="ghost" onClick={() => setQuestions(questions.filter((_, i) => i !== qi))}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((o, oi) => (
                  <label key={oi} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name={`correct-${qi}`}
                      checked={q.correctIndex === oi}
                      onChange={() => updateQ(qi, { correctIndex: oi })}
                    />
                    <Input value={o} onChange={(e) => updateOpt(qi, oi, e.target.value)} placeholder={`Option ${oi + 1}`} />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={mut.isPending || !title || !planId} data-testid="button-save-exam">Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
