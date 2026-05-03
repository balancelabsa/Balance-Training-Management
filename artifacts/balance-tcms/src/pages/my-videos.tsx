import React, { useState } from "react";
import {
  useListMyVideoAssignments,
  useOpenVideoAssignment,
  useStartVideoAssignmentExam,
  useSubmitVideoAssignmentExam,
  getListMyVideoAssignmentsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Video, Lock, Play, FileText, ExternalLink, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useLanguage, useT } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";

function statusBadge(s: string) {
  if (s === "Completed") return <Badge className="bg-emerald-600">{s}</Badge>;
  if (s === "Failed") return <Badge variant="destructive">{s}</Badge>;
  if (s === "ExamPending") return <Badge variant="secondary">Exam Pending</Badge>;
  if (s === "VideoOpened") return <Badge variant="secondary">Video Opened</Badge>;
  return <Badge variant="outline">{s}</Badge>;
}

export default function MyVideos() {
  const { language } = useLanguage();
  const t = useT();
  const { data: assignments, isLoading } = useListMyVideoAssignments();
  const { toast } = useToast();
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: getListMyVideoAssignmentsQueryKey() });

  const [playerFor, setPlayerFor] = useState<any | null>(null);
  const [examState, setExamState] = useState<{ assignmentId: number; questions: any[]; exam: any } | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const openMut = useOpenVideoAssignment({ mutation: { onSuccess: invalidate } });
  const startMut = useStartVideoAssignmentExam();
  const submitMut = useSubmitVideoAssignmentExam({ mutation: { onSuccess: invalidate } });

  const onOpen = (a: any) => {
    setPlayerFor(a);
    openMut.mutate({ id: a.id });
  };
  const onStartExam = async (a: any) => {
    if (a.viewStatus === "NotStarted") {
      toast({ title: t("video.lockedTitle"), description: t("video.lockedDesc"), variant: "destructive" });
      return;
    }
    try {
      const res = await startMut.mutateAsync({ id: a.id });
      setExamState({ assignmentId: a.id, questions: res.questions, exam: res.exam });
      setAnswers({});
    } catch (e: any) {
      toast({ title: t("video.examError"), description: e?.message ?? "", variant: "destructive" });
    }
  };
  const onSubmit = async () => {
    if (!examState) return;
    const result = await submitMut.mutateAsync({
      id: examState.assignmentId,
      data: { answers: examState.questions.map((q) => ({ questionId: q.id, selectedIndex: answers[q.id] ?? -1 })) },
    });
    setExamState(null);
    setAnswers({});
    toast({
      title: result.examStatus === "Passed" ? t("video.examPassed") : t("video.examFailed"),
      description: `${t("video.score")}: ${result.lastScore ?? 0}%`,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.myVideos" />
      {!isLoading && (!assignments || assignments.length === 0) ? (
        <EmptyState icon={Video} titleKey={t("myvideos.empty.title")} descriptionKey={t("myvideos.empty.desc")} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {assignments?.map((a) => {
            const title = language === "ar" ? a.videoTitleAr : a.videoTitleEn;
            const examLocked = a.viewStatus === "NotStarted" && !!a.examId;
            const noAttempts = a.attemptsUsed >= a.maxAttempts && a.examStatus !== "Passed";
            const overdue = (a.daysOverdue ?? 0) > 0;
            return (
              <Card key={a.id} data-testid={`card-assignment-${a.id}`}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base">{title}</CardTitle>
                    {statusBadge(a.finalStatus)}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>{t("video.col.due")}: {a.dueDate}</span>
                    {overdue && <span className="text-destructive flex items-center gap-1"><AlertTriangle className="w-3 h-3" />{a.daysOverdue}d {t("myvideos.overdue")}</span>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {t("myvideos.opens")}: {a.openCount} · {t("myvideos.attempts")}: {a.attemptsUsed}/{a.maxAttempts}
                    {a.lastScore != null && <> · {t("video.score")}: {a.lastScore}%</>}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => onOpen(a)} data-testid={`button-open-video-${a.id}`}>
                      <Play className="w-4 h-4 mr-1" />{t("myvideos.openVideo")}
                    </Button>
                    {a.examId ? (
                      <Button
                        size="sm"
                        variant={examLocked || noAttempts ? "outline" : "secondary"}
                        disabled={examLocked || noAttempts || a.finalStatus === "Completed"}
                        onClick={() => onStartExam(a)}
                        title={examLocked ? t("video.lockedTitle") : noAttempts ? t("video.noAttempts") : ""}
                        data-testid={`button-start-exam-${a.id}`}
                      >
                        {examLocked ? <Lock className="w-4 h-4 mr-1" /> : <FileText className="w-4 h-4 mr-1" />}
                        {a.finalStatus === "Completed" ? <><CheckCircle2 className="w-4 h-4 mr-1" />{t("myvideos.completed")}</> : t("myvideos.takeExam")}
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {playerFor && (
        <Dialog open onOpenChange={(o) => !o && setPlayerFor(null)}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>{language === "ar" ? playerFor.videoTitleAr : playerFor.videoTitleEn}</DialogTitle>
            </DialogHeader>
            {playerFor.videoEmbedUrl ? (
              <iframe src={playerFor.videoEmbedUrl} className="w-full aspect-video rounded border" allow="autoplay" />
            ) : (
              <div className="p-6 text-center text-sm">
                <p className="text-muted-foreground mb-3">{t("video.embed.fallback")}</p>
                <a href={playerFor.googleDriveUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline inline-flex items-center gap-1">
                  <ExternalLink className="w-4 h-4" /> {t("video.openInDrive")}
                </a>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setPlayerFor(null)}>{t("action.close")}</Button>
              {playerFor.examId && (
                <Button onClick={() => { setPlayerFor(null); onStartExam({ ...playerFor, viewStatus: "Opened" }); }} data-testid="button-take-exam-from-player">
                  {t("myvideos.takeExam")}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {examState && (
        <Dialog open onOpenChange={(o) => !o && setExamState(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{examState.exam.title}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {examState.questions.map((q, i) => (
                <div key={q.id} className="border rounded-md p-3">
                  <div className="font-medium mb-2">{i + 1}. {q.text}</div>
                  <div className="space-y-1">
                    {q.options.map((opt: string, idx: number) => (
                      <label key={idx} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          checked={answers[q.id] === idx}
                          onChange={() => setAnswers({ ...answers, [q.id]: idx })}
                          data-testid={`radio-q${q.id}-opt${idx}`}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setExamState(null)}>{t("action.cancel")}</Button>
              <Button
                onClick={onSubmit}
                disabled={submitMut.isPending || examState.questions.some((q) => answers[q.id] == null)}
                data-testid="button-submit-exam"
              >
                {t("myvideos.submitExam")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
