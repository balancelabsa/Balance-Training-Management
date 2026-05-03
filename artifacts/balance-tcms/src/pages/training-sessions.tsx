import React, { useState } from "react";
import {
  useListTrainingSessions,
  useCreateTrainingSession,
  useListTrainingPlans,
  getListTrainingSessionsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { CalendarDays } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function TrainingSessions() {
  const { data: sessions, isLoading } = useListTrainingSessions();
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.trainingSessions" actionKey="action.create" onAction={() => setOpen(true)} />

      {!isLoading && (!sessions || sessions.length === 0) ? (
        <EmptyState
          icon={CalendarDays}
          titleKey="No sessions found"
          descriptionKey="Schedule your first training session."
          actionKey="action.create"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Trainer</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions?.map((session) => (
                <TableRow key={session.id}>
                  <TableCell className="font-medium">{session.planName}</TableCell>
                  <TableCell>{new Date(session.sessionDate).toLocaleDateString()}</TableCell>
                  <TableCell>{session.trainerName}</TableCell>
                  <TableCell>{session.location}</TableCell>
                  <TableCell>{session.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {open && <SessionDialog onClose={() => setOpen(false)} />}
    </div>
  );
}

function SessionDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { data: plans } = useListTrainingPlans();
  const [planId, setPlanId] = useState("");
  const [trainerName, setTrainerName] = useState("");
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("Scheduled");
  const [error, setError] = useState<string | null>(null);

  const mut = useCreateTrainingSession({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListTrainingSessionsQueryKey() });
        onClose();
      },
      onError: (e: any) => setError(e?.message || "Failed"),
    },
  });

  const submit = () => {
    setError(null);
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
        <DialogHeader><DialogTitle>New Training Session</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <Label>Trainer Name *</Label>
            <Input value={trainerName} onChange={(e) => setTrainerName(e.target.value)} data-testid="input-trainer" />
          </div>
          <div>
            <Label>Date *</Label>
            <Input type="date" value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} />
          </div>
          <div>
            <Label>Location *</Label>
            <Input value={location} onChange={(e) => setLocation(e.target.value)} data-testid="input-location" />
          </div>
          <div>
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Scheduled">Scheduled</SelectItem>
                <SelectItem value="In Progress">In Progress</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
                <SelectItem value="Cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={mut.isPending || !planId || !trainerName || !location} data-testid="button-save-session">Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
