import React from "react";
import { useListTrainingPlans } from "@workspace/api-client-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { BookOpen } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function TrainingPlans() {
  const { data: plans, isLoading } = useListTrainingPlans();

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.trainingPlans" actionKey="action.create" onAction={() => {}} />

      {!isLoading && (!plans || plans.length === 0) ? (
        <EmptyState
          icon={BookOpen}
          titleKey="No plans found"
          descriptionKey="Create your first training plan."
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Validity</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plans?.map((plan) => (
                <TableRow key={plan.id}>
                  <TableCell>
                    <div className="font-medium">{plan.name}</div>
                    <div className="text-sm text-muted-foreground" dir="rtl">{plan.nameAr}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={plan.isMandatory ? "default" : "secondary"}>{plan.trainingType}</Badge>
                  </TableCell>
                  <TableCell>{plan.departmentName ?? "-"}</TableCell>
                  <TableCell>{plan.validityMonths ? `${plan.validityMonths} months` : "—"}</TableCell>
                  <TableCell>
                    <Badge variant={plan.status === "Active" ? "default" : "outline"}>{plan.status}</Badge>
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
