import React from "react";
import { useListTrainingSessions } from "@workspace/api-client-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { CalendarDays } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function TrainingSessions() {
  const { data: sessions, isLoading } = useListTrainingSessions();

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.trainingSessions" actionKey="action.create" onAction={() => {}} />
      
      {!isLoading && (!sessions || sessions.length === 0) ? (
        <EmptyState
          icon={CalendarDays}
          titleKey="No sessions found"
          descriptionKey="Schedule your first training session."
          actionKey="action.create"
          onAction={() => {}}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-hidden">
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
    </div>
  );
}
