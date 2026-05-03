import React from "react";
import { useListCompetencies } from "@workspace/api-client-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ShieldCheck } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function Competencies() {
  const { data: competencies, isLoading } = useListCompetencies();

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.competencies" actionKey="action.create" onAction={() => {}} />
      
      {!isLoading && (!competencies || competencies.length === 0) ? (
        <EmptyState
          icon={ShieldCheck}
          titleKey="No competencies found"
          descriptionKey="Record your first competency assessment."
          actionKey="action.create"
          onAction={() => {}}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-hidden">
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
                    <Badge variant={comp.overallResult === "Pass" ? "default" : "destructive"}>
                      {comp.overallResult}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
