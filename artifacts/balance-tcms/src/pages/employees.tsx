import React from "react";
import { useListEmployees } from "@workspace/api-client-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Users } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";

export default function Employees() {
  const { data: employees, isLoading } = useListEmployees();

  return (
    <div className="space-y-6">
      <PageHeader titleKey="nav.employees" actionKey="action.create" onAction={() => {}} />
      
      {!isLoading && (!employees || employees.length === 0) ? (
        <EmptyState
          icon={Users}
          titleKey="No employees found"
          descriptionKey="Add your first employee to get started."
          actionKey="action.create"
          onAction={() => {}}
        />
      ) : (
        <div className="bg-card border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Job Title</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees?.map((emp) => (
                <TableRow key={emp.id}>
                  <TableCell>
                    <Link href={`/employees/${emp.id}`} className="font-medium hover:underline">
                      {emp.fullName}
                    </Link>
                    <div className="text-sm text-muted-foreground">{emp.employeeNumber}</div>
                  </TableCell>
                  <TableCell>{emp.departmentName || "-"}</TableCell>
                  <TableCell>{emp.jobTitleName || "-"}</TableCell>
                  <TableCell>
                    <Badge variant={emp.status === "ACTIVE" ? "default" : "secondary"}>
                      {emp.status}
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
