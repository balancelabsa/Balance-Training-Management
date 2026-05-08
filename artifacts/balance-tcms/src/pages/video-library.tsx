import React, { useState, useMemo } from "react";
import {
  useListTrainingVideos,
  useCreateTrainingVideo,
  useUpdateTrainingVideo,
  useDeleteTrainingVideo,
  useAssignTrainingVideo,
  useGetTrainingVideo,
  useListDepartments,
  useListJobTitles,
  useListEmployees,
  useListTrainingPlans,
  useListExams,
  getListTrainingVideosQueryKey,
  getGetTrainingVideoQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Video, Trash2, Pencil, Users, Play, ExternalLink } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useLanguage, useT } from "@/lib/i18n";
import { useStatusLabel } from "@/lib/translations";
import { pickName } from "@/lib/display";
import { useGetMe } from "@workspace/api-client-react";

const ADMIN_ROLES = ["Super Admin", "Quality Manager", "Trainer"];

function statusVariant(s: string) {
  if (s === "Published") return "default" as const;
  if (s === "Draft") return "secondary" as const;
  return "outline" as const;
}

export default function VideoLibrary() {
  const { language } = useLanguage();
  const t = useT();
  const statusLabel = useStatusLabel();
  const { data: me } = useGetMe();
  const isAdmin = me ? ADMIN_ROLES.includes(me.role) : false;

  const { data: videos, isLoading } = useListTrainingVideos();
  const { data: departments } = useListDepartments();
  const { data: jobTitles } = useListJobTitles();
  const { data: employees } = useListEmployees();
  const { data: plans } = useListTrainingPlans();
  const { data: exams } = useListExams();

  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: getListTrainingVideosQueryKey() });

  const [editing, setEditing] = useState<any | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [assignId, setAssignId] = useState<number | null>(null);

  const createMut = useCreateTrainingVideo({ mutation: { onSuccess: () => { invalidate(); setCreateOpen(false); } } });
  const updateMut = useUpdateTrainingVideo({ mutation: { onSuccess: () => { invalidate(); setEditing(null); } } });
  const deleteMut = useDeleteTrainingVideo({ mutation: { onSuccess: invalidate } });

  return (
    <div className="space-y-6">
      <PageHeader
        titleKey="nav.videoLibrary"
        actionKey={isAdmin ? "video.add" : undefined}
        onAction={isAdmin ? () => setCreateOpen(true) : undefined}
      />

      {!isLoading && (!videos || videos.length === 0) ? (
        <EmptyState
          icon={Video}
          titleKey={t("video.empty.title")}
          descriptionKey={t("video.empty.desc")}
          actionKey={isAdmin ? "video.add" : undefined}
          onAction={isAdmin ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("video.col.title")}</TableHead>
                <TableHead>{t("video.col.dept")}</TableHead>
                <TableHead>{t("video.col.duration")}</TableHead>
                <TableHead>{t("video.col.due")}</TableHead>
                <TableHead>{t("video.col.assigned")}</TableHead>
                <TableHead>{t("video.col.exam")}</TableHead>
                <TableHead>{t("video.col.status")}</TableHead>
                <TableHead className="text-end">{t("video.col.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {videos?.map((v) => (
                <TableRow key={v.id}>
                  <TableCell>
                    <div className="font-medium">{language === "ar" ? v.titleAr : v.titleEn}</div>
                  </TableCell>
                  <TableCell>{pickName(v.departmentName, (v as any).departmentNameAr, language) || "—"}</TableCell>
                  <TableCell>{v.durationMinutes} {t("video.minutes")}</TableCell>
                  <TableCell>{v.dueDate}</TableCell>
                  <TableCell>{v.assignedCount ?? 0}</TableCell>
                  <TableCell>{v.examTitle ? <Badge variant="outline">{v.examTitle}</Badge> : "—"}</TableCell>
                  <TableCell><Badge variant={statusVariant(v.status)}>{statusLabel(v.status)}</Badge></TableCell>
                  <TableCell className="text-end">
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" title={t("video.preview")} onClick={() => setPreviewId(v.id)} data-testid={`button-preview-${v.id}`}>
                        <Play className="w-4 h-4" />
                      </Button>
                      {isAdmin && (
                        <>
                          <Button size="icon" variant="ghost" title={t("video.assign")} onClick={() => setAssignId(v.id)} data-testid={`button-assign-${v.id}`}>
                            <Users className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" title={t("action.edit")} onClick={() => setEditing(v)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" title={t("action.delete")} onClick={() => { if (confirm(t("confirm.delete"))) deleteMut.mutate({ id: v.id }); }}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {(createOpen || editing) && (
        <VideoFormDialog
          initial={editing}
          departments={departments ?? []}
          jobTitles={jobTitles ?? []}
          plans={plans ?? []}
          onClose={() => { setCreateOpen(false); setEditing(null); }}
          onSubmit={(data: any) => {
            if (editing) updateMut.mutate({ id: editing.id, data });
            else createMut.mutate({ data });
          }}
          submitting={createMut.isPending || updateMut.isPending}
        />
      )}
      {previewId && <PreviewDialog id={previewId} onClose={() => setPreviewId(null)} />}
      {assignId && (
        <AssignDialog
          videoId={assignId}
          employees={employees ?? []}
          exams={exams ?? []}
          onClose={() => setAssignId(null)}
          onAssigned={() => { invalidate(); setAssignId(null); }}
        />
      )}
    </div>
  );
}

function VideoFormDialog({ initial, departments, jobTitles, plans, onClose, onSubmit, submitting }: any) {
  const t = useT();
  const { language } = useLanguage();
  const [titleEn, setTitleEn] = useState(initial?.titleEn ?? "");
  const [titleAr, setTitleAr] = useState(initial?.titleAr ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [googleDriveUrl, setGoogleDriveUrl] = useState(initial?.googleDriveUrl ?? "");
  const [departmentId, setDepartmentId] = useState<string>(initial?.departmentId ? String(initial.departmentId) : "none");
  const [planId, setPlanId] = useState<string>(initial?.planId ? String(initial.planId) : "none");
  const [isMandatory, setIsMandatory] = useState(initial?.isMandatory ?? true);
  const [durationMinutes, setDurationMinutes] = useState(initial?.durationMinutes ?? 15);
  const [startDate, setStartDate] = useState(initial?.startDate ?? new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [status, setStatus] = useState(initial?.status ?? "Draft");
  const [jobTitleIds, setJobTitleIds] = useState<number[]>(initial?.jobTitleIds ?? []);

  const submit = () => {
    onSubmit({
      titleEn, titleAr, description: description || null, googleDriveUrl,
      departmentId: departmentId === "none" ? null : Number(departmentId),
      planId: planId === "none" ? null : Number(planId),
      jobTitleIds, isMandatory, durationMinutes: Number(durationMinutes),
      startDate, dueDate, status,
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial ? t("video.edit") : t("video.add")}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>{t("video.field.titleEn")}</Label>
            <Input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} data-testid="input-title-en" />
          </div>
          <div>
            <Label>{t("video.field.titleAr")}</Label>
            <Input value={titleAr} onChange={(e) => setTitleAr(e.target.value)} dir="rtl" data-testid="input-title-ar" />
          </div>
          <div className="col-span-2">
            <Label>{t("video.field.description")}</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
          <div className="col-span-2">
            <Label>{t("video.field.driveUrl")}</Label>
            <Input value={googleDriveUrl} onChange={(e) => setGoogleDriveUrl(e.target.value)} placeholder="https://drive.google.com/file/d/.../view" data-testid="input-drive-url" />
            <p className="text-xs text-muted-foreground mt-1">{t("video.field.driveHelp")}</p>
          </div>
          <div>
            <Label>{t("video.field.dept")}</Label>
            <Select value={departmentId} onValueChange={setDepartmentId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {departments.map((d: any) => <SelectItem key={d.id} value={String(d.id)}>{pickName(d.name, d.nameAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("video.field.plan")}</Label>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {plans.map((p: any) => <SelectItem key={p.id} value={String(p.id)}>{pickName(p.name, p.nameAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("video.field.duration")}</Label>
            <Input type="number" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} />
          </div>
          <div>
            <Label>{t("video.field.status")}</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Draft">{t("status.draft")}</SelectItem>
                <SelectItem value="Published">{t("status.published")}</SelectItem>
                <SelectItem value="Archived">{t("status.archived")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("video.field.start")}</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <Label>{t("video.field.due")}</Label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="col-span-2 flex items-center gap-2">
            <Checkbox checked={isMandatory} onCheckedChange={(v) => setIsMandatory(!!v)} id="mandatory" />
            <Label htmlFor="mandatory">{t("video.field.mandatory")}</Label>
          </div>
          <div className="col-span-2">
            <Label>{t("video.field.jobs")}</Label>
            <div className="grid grid-cols-2 gap-2 mt-1">
              {jobTitles.map((j: any) => (
                <label key={j.id} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={jobTitleIds.includes(j.id)}
                    onCheckedChange={(v) => setJobTitleIds(v ? [...jobTitleIds, j.id] : jobTitleIds.filter((x) => x !== j.id))}
                  />
                  {pickName(j.name, j.nameAr, language)}
                </label>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("action.cancel")}</Button>
          <Button onClick={submit} disabled={submitting || !titleEn || !titleAr || !googleDriveUrl} data-testid="button-save-video">
            {t("action.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PreviewDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const t = useT();
  const { data } = useGetTrainingVideo(id);
  const v = data?.video;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{v?.titleEn ?? "..."}</DialogTitle>
        </DialogHeader>
        {v?.embedUrl ? (
          <iframe src={v.embedUrl} className="w-full aspect-video rounded border" allow="autoplay" />
        ) : v ? (
          <div className="p-6 text-center text-sm">
            <p className="text-muted-foreground mb-3">{t("video.embed.fallback")}</p>
            <a href={v.googleDriveUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline inline-flex items-center gap-1">
              <ExternalLink className="w-4 h-4" /> {t("video.openInDrive")}
            </a>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AssignDialog({ videoId, employees, exams, onClose, onAssigned }: any) {
  const t = useT();
  const { language } = useLanguage();
  const [selected, setSelected] = useState<number[]>([]);
  const [examId, setExamId] = useState<string>("none");
  const [maxAttempts, setMaxAttempts] = useState(3);
  const qc = useQueryClient();
  const mut = useAssignTrainingVideo({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetTrainingVideoQueryKey(videoId) });
        onAssigned();
      },
    },
  });
  const submit = () => mut.mutate({
    id: videoId,
    data: {
      employeeIds: selected,
      examId: examId === "none" ? null : Number(examId),
      maxAttempts,
    },
  });
  const linkedExams = useMemo(() => exams.filter((e: any) => true), [exams]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[80vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t("video.assign.title")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>{t("video.assign.exam")}</Label>
            <Select value={examId} onValueChange={setExamId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— {t("video.assign.noExam")}</SelectItem>
                {linkedExams.map((e: any) => <SelectItem key={e.id} value={String(e.id)}>{pickName(e.title, e.titleAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("video.assign.attempts")}</Label>
            <Input type="number" value={maxAttempts} onChange={(e) => setMaxAttempts(Number(e.target.value))} />
          </div>
          <div>
            <Label>{t("video.assign.employees")}</Label>
            <div className="border rounded-md max-h-64 overflow-y-auto p-2 space-y-1">
              {employees.map((e: any) => (
                <label key={e.id} className="flex items-center gap-2 text-sm py-1">
                  <Checkbox
                    checked={selected.includes(e.id)}
                    onCheckedChange={(v) => setSelected(v ? [...selected, e.id] : selected.filter((x) => x !== e.id))}
                  />
                  <span>{pickName(e.fullName, e.fullNameAr, language)} <span className="text-muted-foreground">— {pickName(e.departmentName, e.departmentNameAr, language) ?? "—"}</span></span>
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-1">{selected.length} {t("video.assign.selected")}</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("action.cancel")}</Button>
          <Button onClick={submit} disabled={!selected.length || mut.isPending} data-testid="button-confirm-assign">{t("video.assign.confirm")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
