import React from "react";
import { useListExams } from "@workspace/api-client-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { FileText } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function Exams() {
  const { data: exams, isLoading } = useListExams();

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.exams" actionKey="action.create" onAction={() => {}} />
      
      {!isLoading && (!exams || exams.length === 0) ? (
        <EmptyState
          icon={FileText}
          titleKey="No exams found"
          descriptionKey="Create your first exam."
          actionKey="action.create"
          onAction={() => {}}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-hidden">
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
    </div>
  );
}
