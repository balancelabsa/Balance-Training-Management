import React, { useState } from "react";
import {
  useListExams,
  useCreateExam,
  useListTrainingPlans,
  getListExamsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { apiPatch } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { useT, useLanguage } from "@/lib/i18n";
import { useDisplayName, pickName } from "@/lib/display";
import { errorKeyFromMutation } from "@/lib/errors";
import { FileText, Plus, Trash2, Pencil } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VersionHistoryDialog, HistoryButton } from "@/components/VersionHistoryDialog";
import { EditReasonField } from "@/components/EditReasonField";

type Q = { text: string; options: string[]; correctIndex: number };

export default function Exams() {
  const t = useT();
  const pick = useDisplayName();
  const { data: exams, isLoading } = useListExams();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [historyId, setHistoryId] = useState<number | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.exams" actionKey="action.create" onAction={() => setOpen(true)} />

      {!isLoading && (!exams || exams.length === 0) ? (
        <EmptyState
          icon={FileText}
          titleKey="exams.empty.title"
          descriptionKey="exams.empty.desc"
          actionKey="action.create"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("label.title")}</TableHead>
                <TableHead>{t("label.plan")}</TableHead>
                <TableHead>{t("label.durationMin")}</TableHead>
                <TableHead>{t("label.passingScore")}</TableHead>
                <TableHead className="w-[110px] text-end">{t("label.actions") || "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {exams?.map((exam: any) => (
                <TableRow key={exam.id}>
                  <TableCell className="font-medium">{pick(exam.title, exam.titleAr)}</TableCell>
                  <TableCell>{pick(exam.planName, exam.planNameAr)}</TableCell>
                  <TableCell>{exam.durationMinutes}</TableCell>
                  <TableCell>{exam.passingScore}%</TableCell>
                  <TableCell className="text-end">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditing(exam)}
                        className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted"
                        data-testid={`btn-edit-exam-${exam.id}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <HistoryButton module="exams" entityId={exam.id} onOpen={setHistoryId} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {open && <ExamDialog onClose={() => setOpen(false)} />}
      {editing && <ExamEditDialog exam={editing} onClose={() => setEditing(null)} />}
      <VersionHistoryDialog
        open={historyId != null}
        onClose={() => setHistoryId(null)}
        module="exams"
        entityId={historyId}
      />
    </div>
  );
}

function ExamDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { language } = useLanguage();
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
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const mut = useCreateExam({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListExamsQueryKey() });
        onClose();
      },
      onError: (e) => setErrorKey(errorKeyFromMutation(e)),
    },
  });

  const updateQ = (idx: number, patch: Partial<Q>) => {
    setQuestions((qs) => qs.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };
  const updateOpt = (qi: number, oi: number, v: string) => {
    setQuestions((qs) => qs.map((q, i) => i === qi ? { ...q, options: q.options.map((o, j) => j === oi ? v : o) } : q));
  };

  const submit = () => {
    setErrorKey(null);
    const cleanQs = questions.filter((q) => q.text.trim() && q.options.every((o) => o.trim()));
    if (cleanQs.length === 0) { setErrorKey("error.atLeastOneQuestion"); return; }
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
        <DialogHeader><DialogTitle>{t("exams.new")}</DialogTitle></DialogHeader>
        <ExamFormBody
          title={title} setTitle={setTitle}
          planId={planId} setPlanId={setPlanId} plans={plans}
          durationMinutes={durationMinutes} setDurationMinutes={setDurationMinutes}
          passingScore={passingScore} setPassingScore={setPassingScore}
          attemptsAllowed={attemptsAllowed} setAttemptsAllowed={setAttemptsAllowed}
          questions={questions} setQuestions={setQuestions}
          updateQ={updateQ} updateOpt={updateOpt}
          showPlan
        />
        {errorKey && <p className="text-sm text-destructive">{t(errorKey)}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("action.cancel")}</Button>
          <Button onClick={submit} disabled={mut.isPending || !title || !planId} data-testid="button-save-exam">{t("action.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ExamEditDialog({ exam, onClose }: { exam: any; onClose: () => void }) {
  const t = useT();
  const { language } = useLanguage();
  const ar = language === "ar";
  const qc = useQueryClient();
  const [title, setTitle] = useState(exam.title ?? "");
  const [durationMinutes, setDurationMinutes] = useState(Number(exam.durationMinutes ?? 30));
  const [passingScore, setPassingScore] = useState(Number(exam.passingScore ?? 70));
  const [attemptsAllowed, setAttemptsAllowed] = useState(Number(exam.attemptsAllowed ?? 3));
  const [questions, setQuestions] = useState<Q[]>(() => {
    const qs = Array.isArray(exam.questions) ? exam.questions : [];
    return qs.length ? qs.map((q: any) => ({
      text: q.text ?? "",
      options: Array.isArray(q.options) ? q.options : ["", "", "", ""],
      correctIndex: Number(q.correctIndex ?? 0),
    })) : [{ text: "", options: ["", "", "", ""], correctIndex: 0 }];
  });
  const [editReason, setEditReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Treat any exam that already has attempts as "published" — always require reason.
  const requireReason = true;

  const mut = useMutation({
    mutationFn: (b: any) => apiPatch(`/api/exams/${exam.id}`, b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: getListExamsQueryKey() }); onClose(); },
    onError: (e: any) => setError(e?.message || (ar ? "تعذر التحديث" : "Update failed")),
  });

  const updateQ = (idx: number, patch: Partial<Q>) =>
    setQuestions((qs) => qs.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  const updateOpt = (qi: number, oi: number, v: string) =>
    setQuestions((qs) => qs.map((q, i) => i === qi ? { ...q, options: q.options.map((o, j) => j === oi ? v : o) } : q));

  const submit = () => {
    setError(null);
    if (editReason.trim().length < 5) {
      setError(ar ? "يلزم سبب التعديل (5 أحرف على الأقل)" : "Edit reason (5+ chars) is required");
      return;
    }
    const cleanQs = questions.filter((q) => q.text.trim() && q.options.every((o) => o.trim()));
    if (cleanQs.length === 0) { setError(ar ? "يلزم سؤال واحد على الأقل" : "At least one question required"); return; }
    mut.mutate({
      title,
      durationMinutes: Number(durationMinutes),
      passingScore: Number(passingScore),
      attemptsAllowed: Number(attemptsAllowed),
      questions: cleanQs.map((q) => ({ text: q.text, kind: "MCQ", options: q.options, correctIndex: q.correctIndex })),
      editReason: editReason.trim(),
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{ar ? "تعديل الاختبار" : "Edit exam"}</DialogTitle></DialogHeader>
        <ExamFormBody
          title={title} setTitle={setTitle}
          planId="" setPlanId={() => {}} plans={undefined}
          durationMinutes={durationMinutes} setDurationMinutes={setDurationMinutes}
          passingScore={passingScore} setPassingScore={setPassingScore}
          attemptsAllowed={attemptsAllowed} setAttemptsAllowed={setAttemptsAllowed}
          questions={questions} setQuestions={setQuestions}
          updateQ={updateQ} updateOpt={updateOpt}
          showPlan={false}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <EditReasonField
            value={editReason} onChange={setEditReason} required={requireReason}
            statusLabel={ar ? "منشور" : "published"}
          />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("action.cancel")}</Button>
          <Button onClick={submit} disabled={mut.isPending || !title} data-testid="button-update-exam">{t("action.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ExamFormBody(props: {
  title: string; setTitle: (v: string) => void;
  planId: string; setPlanId: (v: string) => void; plans: any;
  durationMinutes: number; setDurationMinutes: (v: number) => void;
  passingScore: number; setPassingScore: (v: number) => void;
  attemptsAllowed: number; setAttemptsAllowed: (v: number) => void;
  questions: Q[]; setQuestions: React.Dispatch<React.SetStateAction<Q[]>>;
  updateQ: (idx: number, patch: Partial<Q>) => void;
  updateOpt: (qi: number, oi: number, v: string) => void;
  showPlan: boolean;
}) {
  const t = useT();
  const { language } = useLanguage();
  const { title, setTitle, planId, setPlanId, plans, durationMinutes, setDurationMinutes,
    passingScore, setPassingScore, attemptsAllowed, setAttemptsAllowed,
    questions, setQuestions, updateQ, updateOpt, showPlan } = props;
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <Label>{t("label.title")} *</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} data-testid="input-exam-title" />
        </div>
        {showPlan && (
          <div className="sm:col-span-2">
            <Label>{t("label.plan")} *</Label>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger><SelectValue placeholder={t("label.selectPlan")} /></SelectTrigger>
              <SelectContent>
                {plans?.map((p: any) => <SelectItem key={p.id} value={String(p.id)}>{pickName(p.name, p.nameAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
        <div>
          <Label>{t("label.durationMin")}</Label>
          <Input type="number" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} />
        </div>
        <div>
          <Label>{t("label.passingScorePct")}</Label>
          <Input type="number" value={passingScore} onChange={(e) => setPassingScore(Number(e.target.value))} />
        </div>
        <div>
          <Label>{t("label.attemptsAllowed")}</Label>
          <Input type="number" value={attemptsAllowed} onChange={(e) => setAttemptsAllowed(Number(e.target.value))} />
        </div>
      </div>

      <div className="space-y-3 mt-4">
        <div className="flex items-center justify-between">
          <Label className="text-base">{t("label.questions")}</Label>
          <Button size="sm" variant="outline" onClick={() => setQuestions([...questions, { text: "", options: ["", "", "", ""], correctIndex: 0 }])}>
            <Plus className="w-4 h-4 me-1" /> {t("exams.addQuestion")}
          </Button>
        </div>
        {questions.map((q, qi) => (
          <div key={qi} className="border rounded-md p-3 space-y-2">
            <div className="flex items-start gap-2">
              <Textarea
                className="flex-1"
                rows={2}
                placeholder={`${t("label.question")} ${qi + 1}`}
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
                  <Input value={o} onChange={(e) => updateOpt(qi, oi, e.target.value)} placeholder={`${t("label.option")} ${oi + 1}`} />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
