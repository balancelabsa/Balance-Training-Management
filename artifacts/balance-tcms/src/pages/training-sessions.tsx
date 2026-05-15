import React, { useState } from "react";
import {
  useListTrainingSessions,
  useCreateTrainingSession,
  useListTrainingPlans,
  getListTrainingSessionsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { apiPatch } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { useT, useLanguage } from "@/lib/i18n";
import { pickName, useDisplayName } from "@/lib/display";
import { errorKeyFromMutation } from "@/lib/errors";
import { CalendarDays, Pencil } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VersionHistoryDialog, HistoryButton } from "@/components/VersionHistoryDialog";
import { EditReasonField } from "@/components/EditReasonField";

const STATUS_KEY: Record<string, string> = {
  Scheduled: "status.scheduled",
  "In Progress": "status.inProgress",
  Completed: "status.completed",
  Cancelled: "status.cancelled",
};

export default function TrainingSessions() {
  const t = useT();
  const { language } = useLanguage();
  const pick = useDisplayName();
  const { data: sessions, isLoading } = useListTrainingSessions();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [historyId, setHistoryId] = useState<number | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.trainingSessions" actionKey="action.create" onAction={() => setOpen(true)} />

      {!isLoading && (!sessions || sessions.length === 0) ? (
        <EmptyState
          icon={CalendarDays}
          titleKey="sessions.empty.title"
          descriptionKey="sessions.empty.desc"
          actionKey="action.create"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("label.plan")}</TableHead>
                <TableHead>{t("label.date")}</TableHead>
                <TableHead>{t("label.trainer")}</TableHead>
                <TableHead>{t("label.location")}</TableHead>
                <TableHead>{t("label.status")}</TableHead>
                <TableHead className="w-[110px] text-end">{t("label.actions") || "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions?.map((session: any) => (
                <TableRow key={session.id}>
                  <TableCell className="font-medium">{pick(session.planName, session.planNameAr)}</TableCell>
                  <TableCell>{new Date(session.sessionDate).toLocaleDateString(language === "ar" ? "ar-SA" : "en-GB")}</TableCell>
                  <TableCell>{session.trainerName}</TableCell>
                  <TableCell>{session.location}</TableCell>
                  <TableCell>{t(STATUS_KEY[session.status] ?? session.status)}</TableCell>
                  <TableCell className="text-end">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        title={t("action.edit") || "Edit"}
                        onClick={() => setEditing(session)}
                        className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted"
                        data-testid={`btn-edit-session-${session.id}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <HistoryButton module="trainingSessions" entityId={session.id} onOpen={setHistoryId} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {open && <SessionDialog onClose={() => setOpen(false)} />}
      {editing && <SessionEditDialog session={editing} onClose={() => setEditing(null)} />}
      <VersionHistoryDialog
        open={historyId != null}
        onClose={() => setHistoryId(null)}
        module="trainingSessions"
        entityId={historyId}
      />
    </div>
  );
}

function SessionDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { language } = useLanguage();
  const qc = useQueryClient();
  const { data: plans } = useListTrainingPlans();
  const [planId, setPlanId] = useState("");
  const [trainerName, setTrainerName] = useState("");
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("Scheduled");
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const mut = useCreateTrainingSession({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListTrainingSessionsQueryKey() });
        onClose();
      },
      onError: (e) => setErrorKey(errorKeyFromMutation(e)),
    },
  });

  const submit = () => {
    setErrorKey(null);
    mut.mutate({
      data: {
        planId: Number(planId),
        trainerName,
        sessionDate,
        location,
        notes: notes || null,
        status,
      },
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t("sessions.new")}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Label>{t("label.plan")} *</Label>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger><SelectValue placeholder={t("label.selectPlan")} /></SelectTrigger>
              <SelectContent>
                {plans?.map((p: any) => <SelectItem key={p.id} value={String(p.id)}>{pickName(p.name, p.nameAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("label.trainerName")} *</Label>
            <Input value={trainerName} onChange={(e) => setTrainerName(e.target.value)} data-testid="input-trainer" />
          </div>
          <div>
            <Label>{t("label.date")} *</Label>
            <Input type="date" value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} />
          </div>
          <div>
            <Label>{t("label.location")} *</Label>
            <Input value={location} onChange={(e) => setLocation(e.target.value)} data-testid="input-location" />
          </div>
          <div>
            <Label>{t("label.status")}</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Scheduled">{t("status.scheduled")}</SelectItem>
                <SelectItem value="In Progress">{t("status.inProgress")}</SelectItem>
                <SelectItem value="Completed">{t("status.completed")}</SelectItem>
                <SelectItem value="Cancelled">{t("status.cancelled")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>{t("label.notes")}</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
        </div>
        {errorKey && <p className="text-sm text-destructive">{t(errorKey)}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("action.cancel")}</Button>
          <Button onClick={submit} disabled={mut.isPending || !planId || !trainerName || !location} data-testid="button-save-session">{t("action.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SessionEditDialog({ session, onClose }: { session: any; onClose: () => void }) {
  const t = useT();
  const { language } = useLanguage();
  const ar = language === "ar";
  const qc = useQueryClient();
  const { data: plans } = useListTrainingPlans();
  const [planId, setPlanId] = useState(String(session.planId));
  const [trainerName, setTrainerName] = useState(session.trainerName ?? "");
  const [sessionDate, setSessionDate] = useState(String(session.sessionDate).slice(0, 10));
  const [location, setLocation] = useState(session.location ?? "");
  const [notes, setNotes] = useState(session.notes ?? "");
  const [status, setStatus] = useState(session.status ?? "Scheduled");
  const [editReason, setEditReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const requireReason = session.status === "Completed";

  const mut = useMutation({
    mutationFn: (b: any) => apiPatch(`/api/training-sessions/${session.id}`, b),
    onSuccess: () => { qc.invalidateQueries({ queryKey: getListTrainingSessionsQueryKey() }); onClose(); },
    onError: (e: any) => setError(e?.message || (ar ? "حدث خطأ" : "Update failed")),
  });

  const submit = () => {
    setError(null);
    if (requireReason && editReason.trim().length < 5) {
      setError(ar ? "يلزم سبب التعديل (5 أحرف على الأقل)" : "Edit reason (5+ chars) is required");
      return;
    }
    mut.mutate({
      planId: Number(planId), trainerName, sessionDate, location,
      notes: notes || null, status,
      ...(requireReason ? { editReason: editReason.trim() } : {}),
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{ar ? "تعديل جلسة التدريب" : "Edit training session"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Label>{t("label.plan")} *</Label>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {plans?.map((p: any) => <SelectItem key={p.id} value={String(p.id)}>{pickName(p.name, p.nameAr, language)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("label.trainerName")} *</Label>
            <Input value={trainerName} onChange={(e) => setTrainerName(e.target.value)} data-testid="input-edit-trainer" />
          </div>
          <div>
            <Label>{t("label.date")} *</Label>
            <Input type="date" value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} />
          </div>
          <div>
            <Label>{t("label.location")} *</Label>
            <Input value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
          <div>
            <Label>{t("label.status")}</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Scheduled">{t("status.scheduled")}</SelectItem>
                <SelectItem value="In Progress">{t("status.inProgress")}</SelectItem>
                <SelectItem value="Completed">{t("status.completed")}</SelectItem>
                <SelectItem value="Cancelled">{t("status.cancelled")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>{t("label.notes")}</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
          <EditReasonField
            value={editReason} onChange={setEditReason} required={requireReason}
            statusLabel={t(STATUS_KEY[session.status] ?? session.status)}
          />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("action.cancel")}</Button>
          <Button onClick={submit} disabled={mut.isPending} data-testid="button-update-session">{t("action.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
